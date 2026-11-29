import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { holidays, requests, roomBookings, rooms } from "@/db/schema";
import type { SystemSettings } from "@/lib/settings";
import { isWeekendDate, jakartaToUtc, timeToMinutes, todayInJakarta } from "@/lib/utils";

export type RuleSeverity = "ERROR" | "WARNING";

export type RuleIssue = {
  code: string;
  severity: RuleSeverity;
  message: string;
  field?: string;
};

export type RuleContext = {
  requestType: string;
  activityType?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  participantCount?: number | null;
  speakerStatus?: string | null;
  picName?: string | null;
  hasCommittee: boolean;
  hasProposalOrTor: boolean;
  hasException: boolean;
  bookings: {
    roomId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    participantCount: number;
  }[];
};

/** Mengambil daftar tanggal libur (YYYY-MM-DD). */
export async function getHolidayDates(): Promise<Set<string>> {
  const rows = await db.select({ d: holidays.holidayDate }).from(holidays);
  return new Set(rows.map((r) => String(r.d).slice(0, 10)));
}

/** Jumlah hari kerja antara dua tanggal (tidak termasuk Sabtu, Minggu, dan hari libur). */
export function countWorkingDays(
  fromDate: string,
  toDate: string,
  holidaySet: Set<string>,
): number {
  let count = 0;
  const cursor = new Date(`${fromDate}T00:00:00Z`);
  const end = new Date(`${toDate}T00:00:00Z`);
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) return 0;
  while (cursor < end) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor > end) break;
    const iso = cursor.toISOString().slice(0, 10);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6 && !holidaySet.has(iso)) count += 1;
  }
  return count;
}

export function isWorkingDay(dateStr: string, holidaySet: Set<string>): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  const day = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return day !== 0 && day !== 6 && !holidaySet.has(dateStr);
}

/** Aturan minimal hari kerja berdasarkan jenis kegiatan. */
export function requiredLeadTimeDays(
  activityType: string | null | undefined,
  settings: SystemSettings,
  hasTor: boolean,
): number {
  if (hasTor) return settings.leadTimeTorDays;
  if (activityType === "RAPAT") return settings.leadTimeMeetingDays;
  return settings.leadTimeDefaultDays;
}

/**
 * Evaluasi business rules untuk satu pengajuan.
 * Aturan dibaca dari konfigurasi sistem (tidak di-hardcode di frontend).
 */
export async function evaluateBusinessRules(
  ctx: RuleContext,
  settings: SystemSettings,
): Promise<RuleIssue[]> {
  const issues: RuleIssue[] = [];
  const holidaySet = await getHolidayDates();
  const today = todayInJakarta();

  // 1) Lead time pengajuan (hari kerja)
  if (ctx.startDate && settings.enforceLeadTime && !ctx.hasException) {
    const lead = countWorkingDays(today, ctx.startDate, holidaySet);
    const required = requiredLeadTimeDays(
      ctx.activityType,
      settings,
      ctx.hasProposalOrTor,
    );
    if (ctx.startDate < today) {
      issues.push({
        code: "LEAD_TIME_PAST",
        severity: "ERROR",
        field: "startDate",
        message: `Tanggal kegiatan (${ctx.startDate}) sudah lewat.`,
      });
    } else if (lead < required) {
      issues.push({
        code: "LEAD_TIME",
        severity: "ERROR",
        field: "startDate",
        message: `Pengajuan membutuhkan minimal ${required} hari kerja sebelum pelaksanaan. Sisa waktu saat ini ${lead} hari kerja. Ajukan pengecualian melalui admin bila mendesak.`,
      });
    }
  }

  // 2) Dokumen wajib
  if (
    settings.requireActivityDocument &&
    (ctx.requestType === "EVENT_ONLY" || ctx.requestType === "EVENT_AND_ROOM") &&
    !ctx.hasProposalOrTor
  ) {
    issues.push({
      code: "DOCUMENT_MISSING",
      severity: "ERROR",
      field: "documents",
      message: "Pengajuan kegiatan wajib melampirkan Proposal atau TOR.",
    });
  }

  // 3) Kepastian narasumber
  if (
    ctx.speakerStatus &&
    ctx.speakerStatus !== "NOT_REQUIRED" &&
    ctx.speakerStatus !== "CONFIRMED"
  ) {
    issues.push({
      code: "SPEAKER_UNCONFIRMED",
      severity: "WARNING",
      field: "speakerStatus",
      message: "Status kepastian narasumber belum terkonfirmasi. Lengkapi sebelum persetujuan akhir.",
    });
  }

  // 4) Panitia & PIC
  const spans = [ctx.startDate, ctx.endDate].filter(Boolean) as string[];
  const hasWeekendDate = spans.some((d) => isWeekendDate(d));
  if (settings.requireWeekendCommittee && hasWeekendDate && !ctx.hasCommittee) {
    issues.push({
      code: "WEEKEND_COMMITTEE",
      severity: "WARNING",
      field: "committee",
      message: "Kegiatan pada akhir pekan memerlukan penugasan panitia.",
    });
  }
  if (settings.requirePicForWeekdayActivity && !hasWeekendDate && !ctx.hasCommittee && !ctx.picName) {
    issues.push({
      code: "PIC_MISSING",
      severity: "WARNING",
      field: "picName",
      message: "Kegiatan pada hari kerja tanpa panitia wajib memiliki PIC pelaporan.",
    });
  }

  // 5) Aturan ruangan (kapasitas, jam operasional, tipe pengguna, lead time ruangan)
  if (ctx.bookings.length > 0) {
    const roomRows = await db
      .select()
      .from(rooms)
      .where(inArray(rooms.id, ctx.bookings.map((b) => b.roomId)));
    const roomMap = new Map(roomRows.map((r) => [r.id, r]));

    for (const booking of ctx.bookings) {
      const room = roomMap.get(booking.roomId);
      if (!room) {
        issues.push({
          code: "ROOM_NOT_FOUND",
          severity: "ERROR",
          message: `Ruangan dengan id ${booking.roomId} tidak ditemukan.`,
        });
        continue;
      }
      if (room.status !== "ACTIVE") {
        issues.push({
          code: "ROOM_INACTIVE",
          severity: "ERROR",
          message: `${room.name} berstatus ${room.status} dan tidak dapat dipinjam.`,
        });
      }
      const participants = booking.participantCount || ctx.participantCount || 0;
      if (settings.enforceRoomCapacity && participants > room.capacity) {
        issues.push({
          code: "CAPACITY_EXCEEDED",
          severity: "ERROR",
          field: "participantCount",
          message: `Jumlah peserta (${participants}) melebihi kapasitas ${room.name} (${room.capacity} orang).`,
        });
      }
      const start = timeToMinutes(booking.startTime);
      const end = timeToMinutes(booking.endTime);
      if (end <= start) {
        issues.push({
          code: "INVALID_TIME_RANGE",
          severity: "ERROR",
          message: `Jam selesai harus lebih besar dari jam mulai pada ${room.name}.`,
        });
      }
      const opStart = timeToMinutes(room.operationalStart);
      const opEnd = timeToMinutes(room.operationalEnd);
      if (start < opStart || end > opEnd) {
        issues.push({
          code: "OUTSIDE_OPERATIONAL_HOURS",
          severity: "WARNING",
          message: `Penggunaan ${room.name} di luar jam operasional (${room.operationalStart}–${room.operationalEnd}). Memerlukan persetujuan admin sarana.`,
        });
      }
      if (!ctx.hasException && room.minLeadTimeDays > 0) {
        const lead = countWorkingDays(today, booking.bookingDate, holidaySet);
        if (lead < room.minLeadTimeDays) {
          issues.push({
            code: "ROOM_LEAD_TIME",
            severity: "WARNING",
            message: `${room.name} memerlukan pengajuan minimal ${room.minLeadTimeDays} hari kerja sebelumnya.`,
          });
        }
      }
      if (room.requiresLabApproval) {
        issues.push({
          code: "LAB_APPROVAL_REQUIRED",
          severity: "WARNING",
          message: `${room.name} mensyaratkan persetujuan kepala laboratorium.`,
        });
      }
      // Deteksi bentrok (lapis kedua, lapisan pertama = exclusion constraint DB)
      const conflicts = await findBookingConflicts(booking.roomId, booking.bookingDate, booking.startTime, booking.endTime);
      if (conflicts.length > 0) {
        issues.push({
          code: "ROOM_CONFLICT",
          severity: "ERROR",
          message: `${room.name} sudah dipesan pada ${booking.bookingDate} ${conflicts[0].startTime}–${conflicts[0].endTime}.`,
        });
      }
    }
  }

  return issues;
}

/** Memeriksa bentrok jadwal pada satu ruangan (status aktif penahan slot). */
export async function findBookingConflicts(
  roomId: string,
  bookingDate: string,
  startTime: string,
  endTime: string,
  excludeRequestId?: string,
) {
  const startsAt = jakartaToUtc(bookingDate, startTime);
  const endsAt = jakartaToUtc(bookingDate, endTime);

  const conditions = [
    eq(roomBookings.roomId, roomId),
    inArray(roomBookings.status, ["PENDING", "APPROVED"]),
    sql`${roomBookings.startsAt} < ${endsAt}`,
    sql`${roomBookings.endsAt} > ${startsAt}`,
  ];
  if (excludeRequestId) {
    conditions.push(sql`${roomBookings.requestId} <> ${excludeRequestId}`);
  }

  const rows = await db
    .select({
      id: roomBookings.id,
      startTime: roomBookings.startTime,
      endTime: roomBookings.endTime,
      status: roomBookings.status,
      requestId: roomBookings.requestId,
      registrationNumber: requests.registrationNumber,
    })
    .from(roomBookings)
    .innerJoin(requests, eq(requests.id, roomBookings.requestId))
    .where(and(...conditions))
    .limit(5);

  return rows;
}
