import { and, asc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  buildings,
  requests,
  roomBlackoutDates,
  roomBookings,
  rooms,
} from "@/db/schema";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/session";
import { jakartaToUtc, minutesToTime, timeToMinutes } from "@/lib/utils";

export async function listBuildings() {
  return db
    .select({
      id: buildings.id,
      code: buildings.code,
      name: buildings.name,
      address: buildings.address,
      status: buildings.status,
      sortOrder: buildings.sortOrder,
      roomCount: sql<number>`(SELECT COUNT(*)::int FROM rooms r WHERE r.building_id = ${buildings.id})`,
    })
    .from(buildings)
    .orderBy(asc(buildings.sortOrder), asc(buildings.name));
}

export type RoomFilters = {
  buildingId?: string;
  floor?: number;
  roomType?: string;
  status?: string;
  minCapacity?: number;
  q?: string;
};

export async function listRooms(filters: RoomFilters = {}) {
  const conditions = [];
  if (filters.buildingId) conditions.push(eq(rooms.buildingId, filters.buildingId));
  if (filters.floor !== undefined && filters.floor !== null) conditions.push(eq(rooms.floor, filters.floor));
  if (filters.roomType) conditions.push(eq(rooms.roomType, filters.roomType));
  if (filters.status) conditions.push(eq(rooms.status, filters.status));
  if (filters.minCapacity) conditions.push(gte(rooms.capacity, filters.minCapacity));
  if (filters.q) {
    const like = `%${filters.q}%`;
    conditions.push(or(sql`${rooms.name} ILIKE ${like}`, sql`${rooms.code} ILIKE ${like}`));
  }

  return db
    .select({
      id: rooms.id,
      code: rooms.code,
      name: rooms.name,
      floor: rooms.floor,
      capacity: rooms.capacity,
      roomType: rooms.roomType,
      photoUrl: rooms.photoUrl,
      facilities: rooms.facilities,
      status: rooms.status,
      operationalStart: rooms.operationalStart,
      operationalEnd: rooms.operationalEnd,
      minLeadTimeDays: rooms.minLeadTimeDays,
      maxBookingHours: rooms.maxBookingHours,
      requiresLabApproval: rooms.requiresLabApproval,
      allowedUserTypes: rooms.allowedUserTypes,
      description: rooms.description,
      buildingId: rooms.buildingId,
      buildingName: buildings.name,
      buildingCode: buildings.code,
    })
    .from(rooms)
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(buildings.sortOrder), asc(rooms.floor), asc(rooms.name));
}

export async function getRoomDetail(roomId: string) {
  const [room] = await db
    .select({
      room: rooms,
      building: buildings,
    })
    .from(rooms)
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .where(eq(rooms.id, roomId))
    .limit(1);
  if (!room) throw new ApiError(404, "Ruangan tidak ditemukan");
  return room;
}

export type Slot = { start: string; end: string; label: string; requestId: string | null; status: string };

/** Ketersediaan ruangan pada satu tanggal: daftar slot terpakai per ruangan. */
export async function getRoomAvailability(params: {
  date: string;
  buildingId?: string;
  minCapacity?: number;
}) {
  const roomList = await listRooms({
    buildingId: params.buildingId,
    minCapacity: params.minCapacity,
    status: "ACTIVE",
  });

  const dayStart = jakartaToUtc(params.date, "00:00");
  const dayEnd = jakartaToUtc(params.date, "23:59");

  const bookingRows = await db
    .select({
      roomId: roomBookings.roomId,
      startTime: roomBookings.startTime,
      endTime: roomBookings.endTime,
      status: roomBookings.status,
      requestId: roomBookings.requestId,
      registrationNumber: requests.registrationNumber,
      activityName: requests.proposerName,
    })
    .from(roomBookings)
    .innerJoin(requests, eq(requests.id, roomBookings.requestId))
    .where(
      and(
        eq(roomBookings.bookingDate, params.date),
        inArray(roomBookings.status, ["PENDING", "APPROVED"]),
        gte(roomBookings.endsAt, dayStart),
        lte(roomBookings.startsAt, dayEnd),
      ),
    )
    .orderBy(asc(roomBookings.startTime));

  const blackoutRows = await db
    .select()
    .from(roomBlackoutDates)
    .where(eq(roomBlackoutDates.blackoutDate, params.date));

  return roomList.map((room) => {
    const slots: Slot[] = bookingRows
      .filter((b) => b.roomId === room.id)
      .map((b) => ({
        start: String(b.startTime).slice(0, 5),
        end: String(b.endTime).slice(0, 5),
        label: b.registrationNumber ?? "Dipesan",
        requestId: b.requestId,
        status: b.status,
      }));
    const blackouts = blackoutRows
      .filter((b) => !b.roomId || b.roomId === room.id)
      .map((b) => ({
        start: String(b.startTime).slice(0, 5),
        end: String(b.endTime).slice(0, 5),
        label: b.reason,
        requestId: null,
        status: "BLOCKED",
      }));
    const opStart = timeToMinutes(room.operationalStart);
    const opEnd = timeToMinutes(room.operationalEnd);
    const busyMinutes = [...slots, ...blackouts].reduce(
      (acc, s) => acc + Math.max(0, timeToMinutes(s.end) - timeToMinutes(s.start)),
      0,
    );
    const utilization = opEnd > opStart ? Math.round((busyMinutes / (opEnd - opStart)) * 100) : 0;

    return {
      ...room,
      slots: [...slots, ...blackouts].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
      utilization,
      isBlackout: blackouts.length > 0,
      freeRanges: computeFreeRanges(room.operationalStart, room.operationalEnd, [...slots, ...blackouts]),
    };
  });
}

function computeFreeRanges(opStart: string, opEnd: string, busy: Slot[]): { start: string; end: string }[] {
  const sorted = [...busy].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  const free: { start: string; end: string }[] = [];
  let cursor = timeToMinutes(opStart);
  const end = timeToMinutes(opEnd);
  for (const slot of sorted) {
    const s = Math.max(cursor, timeToMinutes(slot.start));
    const e = Math.min(end, timeToMinutes(slot.end));
    if (s > cursor) free.push({ start: minutesToTime(cursor), end: minutesToTime(s) });
    cursor = Math.max(cursor, e);
  }
  if (cursor < end) free.push({ start: minutesToTime(cursor), end: minutesToTime(end) });
  return free;
}

/** Agenda pemesanan ruangan dalam rentang tanggal (untuk kalender bulanan/mingguan). */
export async function getRoomCalendar(params: {
  from: string;
  to: string;
  roomId?: string;
  buildingId?: string;
  status?: string;
}) {
  const conditions = [
    gte(roomBookings.bookingDate, params.from),
    lte(roomBookings.bookingDate, params.to),
  ];
  if (params.roomId) conditions.push(eq(roomBookings.roomId, params.roomId));
  if (params.buildingId) conditions.push(eq(rooms.buildingId, params.buildingId));
  if (params.status) conditions.push(eq(roomBookings.status, params.status));

  const bookings = await db
    .select({
      id: roomBookings.id,
      bookingDate: roomBookings.bookingDate,
      startTime: roomBookings.startTime,
      endTime: roomBookings.endTime,
      status: roomBookings.status,
      purpose: roomBookings.purpose,
      participantCount: roomBookings.participantCount,
      roomId: rooms.id,
      roomName: rooms.name,
      roomCode: rooms.code,
      buildingName: buildings.name,
      requestId: requests.id,
      registrationNumber: requests.registrationNumber,
      requestStatus: requests.status,
      activityName: activitiesName,
      proposerName: requests.proposerName,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .innerJoin(requests, eq(requests.id, roomBookings.requestId))
    .where(and(...conditions))
    .orderBy(asc(roomBookings.bookingDate), asc(roomBookings.startTime));

  const blackouts = await db
    .select({
      id: roomBlackoutDates.id,
      blackoutDate: roomBlackoutDates.blackoutDate,
      startTime: roomBlackoutDates.startTime,
      endTime: roomBlackoutDates.endTime,
      reason: roomBlackoutDates.reason,
      roomId: roomBlackoutDates.roomId,
    })
    .from(roomBlackoutDates)
    .where(
      and(
        gte(roomBlackoutDates.blackoutDate, params.from),
        lte(roomBlackoutDates.blackoutDate, params.to),
      ),
    );

  return { bookings, blackouts };
}

const activitiesName = sql<string | null>`(SELECT a.name FROM activities a WHERE a.request_id = ${requests.id} LIMIT 1)`;

/** Verifikasi (setujui/tolak) pemesanan ruangan oleh admin sarana. */
export async function setBookingStatus(
  user: AuthUser,
  bookingId: string,
  status: "APPROVED" | "REJECTED" | "CANCELLED",
  notes?: string,
) {
  const [booking] = await db
    .select({ booking: roomBookings, request: requests })
    .from(roomBookings)
    .innerJoin(requests, eq(requests.id, roomBookings.requestId))
    .where(eq(roomBookings.id, bookingId))
    .limit(1);
  if (!booking) throw new ApiError(404, "Pemesanan ruangan tidak ditemukan");

  await db
    .update(roomBookings)
    .set({
      status,
      approvedById: status === "APPROVED" ? user.id : booking.booking.approvedById,
      approvedAt: status === "APPROVED" ? new Date() : booking.booking.approvedAt,
      rejectionReason: status === "REJECTED" ? (notes ?? null) : booking.booking.rejectionReason,
      cancelledAt: status === "CANCELLED" ? new Date() : null,
      notes: notes ?? booking.booking.notes,
      updatedAt: new Date(),
    })
    .where(eq(roomBookings.id, bookingId));

  const allApproved = await db
    .select({ count: sql<number>`COUNT(*)::int` })
    .from(roomBookings)
    .where(
      and(eq(roomBookings.requestId, booking.request.id), inArray(roomBookings.status, ["PENDING"])),
    );

  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: `booking.${status.toLowerCase()}`,
    entityType: "room_booking",
    entityId: bookingId,
    description: `Pemesanan ruangan ${status} untuk ${booking.request.registrationNumber ?? "draft"}`,
    metadata: { notes: notes ?? null },
  });

  return {
    bookingId,
    status,
    remainingPending: Number(allApproved[0]?.count ?? 0),
    requestId: booking.request.id,
  };
}

export async function getRoomUsageStats(from: string, to: string) {
  const rows = await db
    .select({
      roomId: rooms.id,
      roomName: rooms.name,
      buildingName: buildings.name,
      total: sql<number>`COUNT(*)::int`,
      approved: sql<number>`COUNT(*) FILTER (WHERE ${roomBookings.status} = 'APPROVED')::int`,
      hours: sql<number>`COALESCE(SUM(EXTRACT(EPOCH FROM (${roomBookings.endsAt} - ${roomBookings.startsAt})) / 3600), 0)::numeric`,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .where(
      and(
        gte(roomBookings.bookingDate, from),
        lte(roomBookings.bookingDate, to),
        inArray(roomBookings.status, ["PENDING", "APPROVED"]),
      ),
    )
    .groupBy(rooms.id, rooms.name, buildings.name)
    .orderBy(sql`COUNT(*) DESC`)
    .limit(50);

  return rows.map((r) => ({ ...r, hours: Number(r.hours) }));
}

export async function getRoomBlackouts() {
  return db
    .select({
      id: roomBlackoutDates.id,
      blackoutDate: roomBlackoutDates.blackoutDate,
      startTime: roomBlackoutDates.startTime,
      endTime: roomBlackoutDates.endTime,
      reason: roomBlackoutDates.reason,
      roomId: roomBlackoutDates.roomId,
      roomName: rooms.name,
    })
    .from(roomBlackoutDates)
    .leftJoin(rooms, eq(rooms.id, roomBlackoutDates.roomId))
    .orderBy(asc(roomBlackoutDates.blackoutDate));
}

/** Daftar peminjaman milik pengguna. */
export async function listUserBookings(userId: string) {
  return db
    .select({
      id: roomBookings.id,
      bookingDate: roomBookings.bookingDate,
      startTime: roomBookings.startTime,
      endTime: roomBookings.endTime,
      status: roomBookings.status,
      roomName: rooms.name,
      buildingName: buildings.name,
      requestId: requests.id,
      registrationNumber: requests.registrationNumber,
      requestStatus: requests.status,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .innerJoin(requests, eq(requests.id, roomBookings.requestId))
    .where(eq(requests.userId, userId))
    .orderBy(asc(roomBookings.bookingDate));
}

export { isNull };
