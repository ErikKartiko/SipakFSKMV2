import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  activityRequirements,
  approvals,
  budgets,
  committeeMembers,
  committees,
  documents,
  internalTasks,
  requestComments,
  requests,
  roles,
  roomBookings,
  rooms,
  buildings,
  users,
  userRoles,
} from "@/db/schema";
import type { AuthUser } from "@/lib/auth/session";
import { ApiError } from "@/lib/api";
import { logActivity, recordApproval } from "@/lib/audit";
import { nextRegistrationNumber } from "@/lib/registration-number";
import { createNotifications, sendRequestEventEmail } from "@/lib/notifications";
import { getSettings } from "@/lib/settings";
import { evaluateBusinessRules, type RuleIssue } from "@/lib/workflows/business-rules";
import {
  canTransition,
  CANCELLABLE_BY_OWNER,
  EDITABLE_BY_OWNER,
  STATUS_META,
  type RequestStatus,
} from "@/lib/workflows/status";
import { jakartaToUtc } from "@/lib/utils";
import type { requestPayloadSchema } from "@/lib/validations";
import type { RoleCode } from "@/lib/constants";

type RequestPayload = ReturnType<typeof requestPayloadSchema.parse> extends infer T
  ? T extends object
    ? T
    : never
  : never;

const ACTIVE_BOOKING_STATUSES = ["PENDING", "APPROVED"] as const;

export async function getUserIdsWithRoles(codes: RoleCode[]): Promise<string[]> {
  const rows = await db
    .selectDistinct({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(and(inArray(roles.code, codes), eq(users.status, "ACTIVE")));
  return rows.map((r) => r.userId);
}

function bookingRange(b: { bookingDate: string; startTime: string; endTime: string }) {
  return {
    startsAt: jakartaToUtc(b.bookingDate, b.startTime),
    endsAt: jakartaToUtc(b.bookingDate, b.endTime),
  };
}

/** Membuat draft pengajuan lengkap (header + activity + budget + bookings + kebutuhan). */
export async function createRequest(
  user: AuthUser,
  payload: RequestPayload,
  meta?: { ipAddress?: string; userAgent?: string },
): Promise<{ id: string }> {
  validatePayloadShape(payload);

  const [inserted] = await db
    .insert(requests)
    .values({
      requestType: payload.requestType,
      userId: user.id,
      departmentId: user.departmentId,
      status: "DRAFT",
      proposerName: payload.proposer.proposerName,
      proposerNipNim: payload.proposer.proposerNipNim || user.nipNim,
      proposerEmail: payload.proposer.proposerEmail,
      proposerPhone: payload.proposer.proposerPhone || user.phone,
      programStudi: payload.proposer.programStudi || user.departmentName,
      unitOrganization: payload.proposer.unitOrganization,
      responsibleName: payload.proposer.responsibleName || payload.proposer.proposerName,
      responsibleContact: payload.proposer.responsibleContact || payload.proposer.proposerPhone,
      exceptionReason: payload.exceptionReason || null,
    })
    .returning({ id: requests.id });

  const requestId = inserted.id;

  await db.transaction(async (tx) => {
    if (payload.requestType !== "ROOM_ONLY") {
      const activity = payload.activity;
      const schedule = payload.schedule;
      if (!activity) throw new ApiError(400, "Data kegiatan wajib diisi");
      await tx.insert(activities).values({
        requestId,
        name: activity.name,
        activityType: activity.activityType,
        organizer: activity.organizer || null,
        description: activity.description || null,
        objectives: activity.objectives || null,
        targetParticipants: activity.targetParticipants || null,
        participantCount: activity.participantCount ?? 0,
        speakerName: activity.speakerName || null,
        speakerInstitution: activity.speakerInstitution || null,
        speakerStatus: activity.speakerStatus,
        speakerHonorarium: String(activity.speakerHonorarium ?? 0),
        notes: activity.notes || null,
        picName: activity.picName || null,
        picPhone: activity.picPhone || null,
        startDate: schedule?.startDate ?? null,
        endDate: schedule?.endDate || schedule?.startDate || null,
        prepDate: schedule?.prepDate || null,
        startTime: schedule?.startTime ?? null,
        endTime: schedule?.endTime ?? null,
        facilityDate: schedule?.facilityDate || null,
        facilityStart: schedule?.facilityStart || null,
        facilityEnd: schedule?.facilityEnd || null,
        scheduleNotes: schedule?.scheduleNotes || null,
      });
    } else if (payload.activity?.name) {
      // Peminjaman ruangan tetap menyimpan judul singkat sebagai activity opsional
      await tx.insert(activities).values({
        requestId,
        name: payload.activity.name,
        activityType: payload.activity.activityType ?? "LAINNYA",
        participantCount: payload.activity.participantCount ?? 0,
        startDate: payload.schedule?.startDate ?? null,
        endDate: payload.schedule?.endDate ?? payload.schedule?.startDate ?? null,
        startTime: payload.schedule?.startTime ?? null,
        endTime: payload.schedule?.endTime ?? null,
        description: payload.activity.description || null,
      });
    }

    if (payload.budget && payload.requestType !== "ROOM_ONLY") {
      await tx.insert(budgets).values({
        requestId,
        fundingSource: payload.budget.fundingSource || null,
        fundStatus: payload.budget.fundStatus,
        estimatedAmount: String(payload.budget.estimatedAmount ?? 0),
        requestedAmount: String(payload.budget.requestedAmount ?? 0),
        notes: payload.budget.notes || null,
        updatedById: user.id,
      });
    }

    await syncBookings(tx, requestId, payload.bookings, payload.requestType);
    await syncRequirements(tx, requestId, payload.requirements);
  });

  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: "request.create_draft",
    entityType: "request",
    entityId: requestId,
    description: `Membuat draft pengajuan ${payload.requestType}`,
    ipAddress: meta?.ipAddress ?? null,
    userAgent: meta?.userAgent ?? null,
  });

  return { id: requestId };
}

function validatePayloadShape(payload: RequestPayload) {
  if (payload.requestType === "EVENT_ONLY" && payload.bookings.length > 0) {
    throw new ApiError(400, "Pengajuan kegiatan saja tidak boleh memuat peminjaman ruangan");
  }
  if (payload.requestType === "ROOM_ONLY" && payload.bookings.length === 0) {
    throw new ApiError(400, "Peminjaman ruangan membutuhkan minimal satu ruangan dan jadwal");
  }
  if (payload.requestType !== "ROOM_ONLY" && !payload.activity?.name) {
    throw new ApiError(400, "Nama kegiatan wajib diisi");
  }
  if (payload.requestType !== "ROOM_ONLY" && !payload.schedule?.startDate) {
    throw new ApiError(400, "Tanggal kegiatan wajib diisi");
  }
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function syncBookings(
  tx: Tx,
  requestId: string,
  bookings: RequestPayload["bookings"],
  requestType: string,
) {
  await tx.delete(roomBookings).where(eq(roomBookings.requestId, requestId));
  if (requestType === "EVENT_ONLY" || bookings.length === 0) return;

  for (const b of bookings) {
    const roomRows = await tx.select().from(rooms).where(eq(rooms.id, b.roomId)).limit(1);
    const room = roomRows[0];
    if (!room) throw new ApiError(400, "Ruangan yang dipilih tidak ditemukan");
    if (room.status !== "ACTIVE") {
      throw new ApiError(400, `${room.name} tidak tersedia untuk dipinjam (status ${room.status})`);
    }
    const { startsAt, endsAt } = bookingRange(b);
    if (endsAt <= startsAt) {
      throw new ApiError(400, `Jam selesai harus setelah jam mulai pada ${room.name}`);
    }
    await tx.insert(roomBookings).values({
      requestId,
      roomId: b.roomId,
      bookingDate: b.bookingDate,
      startTime: b.startTime,
      endTime: b.endTime,
      startsAt,
      endsAt,
      purpose: b.purpose || null,
      participantCount: b.participantCount ?? 0,
      facilitiesNeeded: b.facilitiesNeeded ?? [],
      notes: b.notes || null,
      status: "PENDING",
    });
  }
}

async function syncRequirements(
  tx: Tx,
  requestId: string,
  requirements: RequestPayload["requirements"],
) {
  await tx.delete(activityRequirements).where(eq(activityRequirements.requestId, requestId));
  for (const r of requirements) {
    await tx.insert(activityRequirements).values({
      requestId,
      requirementType: r.requirementType,
      quantity: r.quantity ?? 1,
      unit: r.unit || null,
      details: r.details ?? null,
      notes: r.notes || null,
      status: "PENDING",
    });
  }
}

async function loadRequestAggregate(requestId: string) {
  const [request] = await db.select().from(requests).where(eq(requests.id, requestId)).limit(1);
  if (!request) throw new ApiError(404, "Pengajuan tidak ditemukan");
  const activityRows = await db
    .select()
    .from(activities)
    .where(eq(activities.requestId, requestId))
    .limit(1);
  const budgetRows = await db.select().from(budgets).where(eq(budgets.requestId, requestId)).limit(1);
  const bookingRows = await db
    .select({
      booking: roomBookings,
      room: rooms,
      building: buildings,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .where(eq(roomBookings.requestId, requestId))
    .orderBy(asc(roomBookings.bookingDate), asc(roomBookings.startTime));
  const requirementRows = await db
    .select()
    .from(activityRequirements)
    .where(eq(activityRequirements.requestId, requestId));
  const documentRows = await db
    .select()
    .from(documents)
    .where(eq(documents.requestId, requestId))
    .orderBy(desc(documents.createdAt));
  const committeeRows = await db
    .select()
    .from(committees)
    .where(eq(committees.requestId, requestId));
  const memberRows = committeeRows.length
    ? await db
        .select()
        .from(committeeMembers)
        .where(inArray(committeeMembers.committeeId, committeeRows.map((c) => c.id)))
    : [];
  const approvalRows = await db
    .select()
    .from(approvals)
    .where(eq(approvals.requestId, requestId))
    .orderBy(asc(approvals.createdAt));
  const commentRows = await db
    .select()
    .from(requestComments)
    .where(eq(requestComments.requestId, requestId))
    .orderBy(asc(requestComments.createdAt));
  const taskRows = await db
    .select()
    .from(internalTasks)
    .where(eq(internalTasks.requestId, requestId))
    .orderBy(desc(internalTasks.createdAt));
  const proposerRows = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email, nipNim: users.nipNim })
    .from(users)
    .where(eq(users.id, request.userId))
    .limit(1);

  return {
    request,
    activity: activityRows[0] ?? null,
    budget: budgetRows[0] ?? null,
    bookings: bookingRows,
    requirements: requirementRows,
    documents: documentRows,
    committees: committeeRows.map((c) => ({
      ...c,
      members: memberRows.filter((m) => m.committeeId === c.id),
    })),
    approvals: approvalRows,
    comments: commentRows,
    tasks: taskRows,
    proposer: proposerRows[0] ?? null,
  };
}

export type RequestAggregate = Awaited<ReturnType<typeof loadRequestAggregate>>;

export async function getRequestDetail(requestId: string) {
  return loadRequestAggregate(requestId);
}

export function assertCanView(user: AuthUser, request: { userId: string }, isAdmin: boolean) {
  if (isAdmin || request.userId === user.id) return;
  throw new ApiError(403, "Anda tidak berhak melihat pengajuan ini");
}

/** Mengubah draft / pengajuan yang diminta revisi. */
export async function updateRequest(
  user: AuthUser,
  requestId: string,
  payload: RequestPayload,
  isAdmin: boolean,
): Promise<{ id: string }> {
  const [request] = await db.select().from(requests).where(eq(requests.id, requestId)).limit(1);
  if (!request) throw new ApiError(404, "Pengajuan tidak ditemukan");
  if (!isAdmin && request.userId !== user.id) {
    throw new ApiError(403, "Anda tidak berhak mengubah pengajuan ini");
  }
  if (!EDITABLE_BY_OWNER.includes(request.status as RequestStatus) && !isAdmin) {
    throw new ApiError(409, `Pengajuan berstatus ${STATUS_META[request.status as RequestStatus]?.label ?? request.status} tidak dapat diubah`);
  }

  validatePayloadShape(payload);

  await db.transaction(async (tx) => {
    await tx
      .update(requests)
      .set({
        requestType: payload.requestType,
        proposerName: payload.proposer.proposerName,
        proposerNipNim: payload.proposer.proposerNipNim || null,
        proposerEmail: payload.proposer.proposerEmail,
        proposerPhone: payload.proposer.proposerPhone || null,
        programStudi: payload.proposer.programStudi || null,
        unitOrganization: payload.proposer.unitOrganization || null,
        responsibleName: payload.proposer.responsibleName || null,
        responsibleContact: payload.proposer.responsibleContact || null,
        exceptionReason: payload.exceptionReason || null,
        updatedAt: new Date(),
      })
      .where(eq(requests.id, requestId));

    if (payload.requestType !== "ROOM_ONLY" && payload.activity) {
      const a = payload.activity;
      const s = payload.schedule;
      const existing = await tx
        .select({ id: activities.id })
        .from(activities)
        .where(eq(activities.requestId, requestId))
        .limit(1);
      const values = {
        name: a.name,
        activityType: a.activityType,
        organizer: a.organizer || null,
        description: a.description || null,
        objectives: a.objectives || null,
        targetParticipants: a.targetParticipants || null,
        participantCount: a.participantCount ?? 0,
        speakerName: a.speakerName || null,
        speakerInstitution: a.speakerInstitution || null,
        speakerStatus: a.speakerStatus,
        speakerHonorarium: String(a.speakerHonorarium ?? 0),
        notes: a.notes || null,
        picName: a.picName || null,
        picPhone: a.picPhone || null,
        startDate: s?.startDate ?? null,
        endDate: s?.endDate || s?.startDate || null,
        prepDate: s?.prepDate || null,
        startTime: s?.startTime ?? null,
        endTime: s?.endTime ?? null,
        facilityDate: s?.facilityDate || null,
        facilityStart: s?.facilityStart || null,
        facilityEnd: s?.facilityEnd || null,
        scheduleNotes: s?.scheduleNotes || null,
        updatedAt: new Date(),
      };
      if (existing[0]) {
        await tx.update(activities).set(values).where(eq(activities.id, existing[0].id));
      } else {
        await tx.insert(activities).values({ ...values, requestId });
      }
    }

    if (payload.budget && payload.requestType !== "ROOM_ONLY") {
      const b = payload.budget;
      const values = {
        fundingSource: b.fundingSource || null,
        fundStatus: b.fundStatus,
        estimatedAmount: String(b.estimatedAmount ?? 0),
        requestedAmount: String(b.requestedAmount ?? 0),
        notes: b.notes || null,
        updatedById: user.id,
        updatedAt: new Date(),
      };
      const existing = await tx
        .select({ id: budgets.id })
        .from(budgets)
        .where(eq(budgets.requestId, requestId))
        .limit(1);
      if (existing[0]) {
        await tx.update(budgets).set(values).where(eq(budgets.id, existing[0].id));
      } else {
        await tx.insert(budgets).values({ ...values, requestId });
      }
    }

    await syncBookings(tx, requestId, payload.bookings, payload.requestType);
    await syncRequirements(tx, requestId, payload.requirements);
  });

  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: "request.update",
    entityType: "request",
    entityId: requestId,
    description: "Memperbarui data pengajuan",
  });

  return { id: requestId };
}

/** Mengirim pengajuan: validasi aturan bisnis, buat nomor registrasi, notifikasi admin. */
export async function submitRequest(
  user: AuthUser,
  requestId: string,
  options: { exceptionReason?: string; force?: boolean } = {},
): Promise<{ registrationNumber: string; issues: RuleIssue[] }> {
  const settings = await getSettings();
  const aggregate = await loadRequestAggregate(requestId);
  const request = aggregate.request;

  if (request.userId !== user.id && !["ADMIN", "SUPER_ADMIN"].some((r) => user.roles.includes(r as RoleCode))) {
    throw new ApiError(403, "Anda tidak berhak mengirim pengajuan ini");
  }
  if (!EDITABLE_BY_OWNER.includes(request.status as RequestStatus)) {
    throw new ApiError(409, "Pengajuan ini sudah dikirim dan tidak dapat dikirim ulang");
  }

  const ctx = {
    requestType: request.requestType,
    activityType: aggregate.activity?.activityType ?? null,
    startDate: aggregate.activity?.startDate ?? null,
    endDate: aggregate.activity?.endDate ?? null,
    participantCount: aggregate.activity?.participantCount ?? 0,
    speakerStatus: aggregate.activity?.speakerStatus ?? null,
    picName: aggregate.activity?.picName ?? null,
    hasCommittee: aggregate.committees.some((c) => c.members.length > 0),
    hasProposalOrTor: aggregate.documents.some(
      (d) => d.isCurrent && ["PROPOSAL", "TOR"].includes(d.documentType),
    ),
    hasException: Boolean(request.exceptionReason || options.exceptionReason),
    bookings: aggregate.bookings.map((b) => ({
      roomId: b.booking.roomId,
      bookingDate: String(b.booking.bookingDate).slice(0, 10),
      startTime: String(b.booking.startTime).slice(0, 5),
      endTime: String(b.booking.endTime).slice(0, 5),
      participantCount: b.booking.participantCount,
    })),
  };

  if (options.exceptionReason) {
    await db
      .update(requests)
      .set({ exceptionReason: options.exceptionReason })
      .where(eq(requests.id, requestId));
    ctx.hasException = true;
  }

  const issues = await evaluateBusinessRules(ctx, settings);
  const blockers = issues.filter((i) => i.severity === "ERROR");
  if (blockers.length > 0 && !ctx.hasException && !options.force) {
    throw new ApiError(422, "Pengajuan belum memenuhi ketentuan sistem", { issues });
  }

  const year = new Date().getFullYear();
  const registrationNumber =
    request.registrationNumber ?? (await nextRegistrationNumber(db, year));

  const budget = aggregate.budget;
  const waitingBudget =
    budget && ["NOT_AVAILABLE", "WAITING_CONFIRMATION", "UNKNOWN"].includes(budget.fundStatus);
  const waitingRoom = aggregate.bookings.some((b) => b.booking.status === "PENDING");

  let nextStatus: RequestStatus = "SUBMITTED";
  if (request.requestType !== "EVENT_ONLY" && waitingRoom) nextStatus = "SUBMITTED";
  else if (waitingBudget) nextStatus = "SUBMITTED";

  await db.transaction(async (tx) => {
    await tx
      .update(requests)
      .set({
        status: nextStatus,
        registrationNumber,
        submittedAt: new Date(),
        updatedAt: new Date(),
        revisionNote: null,
      })
      .where(eq(requests.id, requestId));

    await tx.insert(approvals).values({
      requestId,
      stage: "PENGAJUAN",
      action: "SUBMIT",
      statusBefore: request.status,
      statusAfter: nextStatus,
      actorId: user.id,
      actorName: user.fullName,
      notes: ctx.hasException
        ? `Pengecualian diminta: ${request.exceptionReason ?? options.exceptionReason}`
        : blockers.length > 0
          ? "Dikirim dengan pengecualian admin"
          : null,
    });
  });

  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: "request.submit",
    entityType: "request",
    entityId: requestId,
    description: `Mengirim pengajuan ${registrationNumber}`,
    metadata: { issues, waitingBudget, waitingRoom },
  });

  const adminIds = await getUserIdsWithRoles(["ADMIN", "SUPER_ADMIN", "ACTIVITY_ADMIN"]);
  const activityName = aggregate.activity?.name ?? "Peminjaman Ruangan";
  await createNotifications(
    adminIds.map((id) => ({
      userId: id,
      type: "REQUEST_SUBMITTED",
      title: `Pengajuan baru ${registrationNumber}`,
      message: `${user.fullName} mengirim pengajuan "${activityName}" untuk diverifikasi.`,
      linkUrl: `/admin/requests/${requestId}`,
      requestId,
    })),
  );

  if (request.proposerEmail) {
    await sendRequestEventEmail({
      to: request.proposerEmail,
      registrationNumber,
      activityName,
      statusLabel: STATUS_META[nextStatus].label,
      detailUrl: `${settings.appUrl}/requests/${requestId}`,
      heading: "Pengajuan Berhasil Dikirim",
      message: `Pengajuan Anda telah diterima sistem dan menunggu verifikasi administrator.`,
    });
  }

  return { registrationNumber, issues };
}

/** Membatalkan pengajuan dan melepaskan seluruh slot ruangan. */
export async function cancelRequest(
  user: AuthUser,
  requestId: string,
  reason: string,
  isAdmin: boolean,
): Promise<void> {
  const [request] = await db.select().from(requests).where(eq(requests.id, requestId)).limit(1);
  if (!request) throw new ApiError(404, "Pengajuan tidak ditemukan");
  if (!isAdmin && request.userId !== user.id) {
    throw new ApiError(403, "Anda tidak berhak membatalkan pengajuan ini");
  }
  if (!isAdmin && !CANCELLABLE_BY_OWNER.includes(request.status as RequestStatus)) {
    throw new ApiError(409, "Pengajuan dengan status ini tidak dapat dibatalkan");
  }
  if (!reason || reason.trim().length < 5) {
    throw new ApiError(400, "Alasan pembatalan wajib diisi (minimal 5 karakter)");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(requests)
      .set({
        status: "CANCELLED",
        cancelReason: reason,
        cancelledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(requests.id, requestId));
    // Slot ruangan dilepaskan agar dapat dipesan pengguna lain
    await tx
      .update(roomBookings)
      .set({ status: "CANCELLED", cancelledAt: new Date(), updatedAt: new Date() })
      .where(
        and(eq(roomBookings.requestId, requestId), inArray(roomBookings.status, ["PENDING", "APPROVED"])),
      );
    await tx.insert(approvals).values({
      requestId,
      stage: "PEMBATALAN",
      action: "CANCEL",
      statusBefore: request.status,
      statusAfter: "CANCELLED",
      actorId: user.id,
      actorName: user.fullName,
      notes: reason,
    });
  });

  const settings = await getSettings();
  await notifyOwner(request, user, "REQUEST_CANCELLED", "Pengajuan Dibatalkan", settings.appUrl);
}

export type AdminAction =
  | "verify"
  | "revision"
  | "approve"
  | "reject"
  | "status"
  | "start"
  | "complete"
  | "request_report"
  | "close";

const ACTION_TARGET: Record<AdminAction, RequestStatus | null> = {
  verify: "VERIFIED",
  revision: "REVISION_REQUIRED",
  approve: "APPROVED",
  reject: "REJECTED",
  status: null,
  start: "IN_PROGRESS",
  complete: "COMPLETED",
  request_report: "REPORT_PENDING",
  close: "CLOSED",
};

/** Tindakan admin: verifikasi, revisi, persetujuan, penolakan, dan transisi lanjutan. */
export async function adminAction(
  user: AuthUser,
  requestId: string,
  action: AdminAction,
  options: { notes?: string; status?: string; approvedAmount?: number; fundStatus?: string } = {},
): Promise<{ status: RequestStatus }> {
  const aggregate = await loadRequestAggregate(requestId);
  const request = aggregate.request;
  const from = request.status as RequestStatus;

  let to = ACTION_TARGET[action] ?? (options.status as RequestStatus | undefined);
  if (!to) throw new ApiError(400, "Status tujuan wajib ditentukan");
  if (!canTransition(from, to)) {
    throw new ApiError(409, `Perubahan status ${STATUS_META[from]?.label ?? from} → ${STATUS_META[to]?.label ?? to} tidak diizinkan oleh workflow`);
  }

  if (action === "revision" && (!options.notes || options.notes.trim().length < 5)) {
    throw new ApiError(400, "Catatan revisi wajib diisi agar pengusul mengetahui perbaikan yang diminta");
  }
  if (action === "reject" && (!options.notes || options.notes.trim().length < 5)) {
    throw new ApiError(400, "Alasan penolakan wajib diisi");
  }

  if (action === "approve") {
    const pendingRoom = aggregate.bookings.find((b) => b.booking.status === "PENDING");
    if (pendingRoom && request.requestType !== "EVENT_ONLY") {
      throw new ApiError(
        409,
        `Ruangan ${pendingRoom.room.name} belum diverifikasi admin sarana. Verifikasi peminjaman terlebih dahulu.`,
      );
    }
    const budget = aggregate.budget;
    if (budget && ["NOT_AVAILABLE", "WAITING_CONFIRMATION"].includes(budget.fundStatus)) {
      throw new ApiError(
        409,
        "Anggaran belum tersedia. Gunakan status Menunggu Anggaran atau perbarui status dana terlebih dahulu.",
      );
    }
  }

  await db.transaction(async (tx) => {
    const patch: Record<string, unknown> = { status: to, updatedAt: new Date() };
    if (to === "VERIFIED") patch.verifiedAt = new Date();
    if (to === "APPROVED") patch.approvedAt = new Date();
    if (to === "REJECTED") {
      patch.rejectedAt = new Date();
      patch.rejectReason = options.notes ?? null;
    }
    if (to === "REVISION_REQUIRED") {
      patch.revisionNote = options.notes ?? null;
      patch.revisionCount = sql`${requests.revisionCount} + 1`;
    }
    if (to === "IN_PROGRESS") patch.startedAt = new Date();
    if (to === "COMPLETED") patch.completedAt = new Date();
    if (to === "CLOSED") patch.closedAt = new Date();
    if (options.notes) patch.adminNote = options.notes;

    await tx.update(requests).set(patch).where(eq(requests.id, requestId));

    if (action === "approve") {
      await tx
        .update(roomBookings)
        .set({
          status: "APPROVED",
          approvedById: user.id,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(roomBookings.requestId, requestId), eq(roomBookings.status, "PENDING")));
    }

    if (action === "reject") {
      // Slot ruangan dilepaskan saat pengajuan ditolak
      await tx
        .update(roomBookings)
        .set({
          status: "REJECTED",
          rejectionReason: options.notes ?? null,
          updatedAt: new Date(),
        })
        .where(and(eq(roomBookings.requestId, requestId), eq(roomBookings.status, "PENDING")));
    }

    if (typeof options.approvedAmount === "number" || options.fundStatus) {
      const budgetValues: Record<string, unknown> = { updatedById: user.id, updatedAt: new Date() };
      if (typeof options.approvedAmount === "number") {
        budgetValues.approvedAmount = String(options.approvedAmount);
        budgetValues.approvedAt = new Date();
      }
      if (options.fundStatus) budgetValues.fundStatus = options.fundStatus;
      await tx.update(budgets).set(budgetValues).where(eq(budgets.requestId, requestId));
    }

    await tx.insert(approvals).values({
      requestId,
      stage: action.toUpperCase(),
      action: action.toUpperCase(),
      statusBefore: from,
      statusAfter: to,
      actorId: user.id,
      actorName: user.fullName,
      notes: options.notes ?? null,
    });
  });

  const settings = await getSettings();
  const notifType = `REQUEST_${action.toUpperCase()}`;
  const heading =
    action === "approve"
      ? "Pengajuan Disetujui"
      : action === "reject"
        ? "Pengajuan Ditolak"
        : action === "revision"
          ? "Pengajuan Perlu Direvisi"
          : action === "verify"
            ? "Pengajuan Terverifikasi"
            : `Status Berubah Menjadi ${STATUS_META[to].label}`;

  await notifyOwner(request, user, notifType, heading, settings.appUrl, options.notes ?? null);

  if (action === "verify") {
    const facilityAdmins = await getUserIdsWithRoles(["FACILITY_ADMIN", "SUPER_ADMIN"]);
    if (aggregate.bookings.length > 0) {
      await createNotifications(
        facilityAdmins.map((id) => ({
          userId: id,
          type: "ROOM_VERIFICATION_NEEDED",
          title: `Perlu verifikasi ruangan ${request.registrationNumber ?? ""}`,
          message: `${aggregate.bookings.length} pemesanan ruangan menunggu verifikasi admin sarana.`,
          linkUrl: `/admin/requests/${requestId}`,
          requestId,
        })),
      );
    }
  }

  return { status: to };
}

async function notifyOwner(
  request: { id: string; userId: string; proposerEmail: string | null; registrationNumber: string | null },
  actor: AuthUser,
  type: string,
  heading: string,
  appUrl: string,
  note?: string | null,
) {
  const [activity] = await db
    .select({ name: activities.name })
    .from(activities)
    .where(eq(activities.requestId, request.id))
    .limit(1);
  const activityName = activity?.name ?? "Peminjaman Ruangan";
  const [statusRow] = await db
    .select({ status: requests.status })
    .from(requests)
    .where(eq(requests.id, request.id))
    .limit(1);

  await createNotifications([
    {
      userId: request.userId,
      type,
      title: heading,
      message: `${activityName} — ${request.registrationNumber ?? "draft"}${note ? `. Catatan: ${note}` : ""}`,
      linkUrl: `/requests/${request.id}`,
      requestId: request.id,
    },
  ]);

  await logActivity({
    actorId: actor.id,
    actorName: actor.fullName,
    action: `request.${type.toLowerCase()}`,
    entityType: "request",
    entityId: request.id,
    description: `${heading} oleh ${actor.fullName}`,
    metadata: { note: note ?? null },
  });

  if (request.proposerEmail) {
    await sendRequestEventEmail({
      to: request.proposerEmail,
      registrationNumber: request.registrationNumber,
      activityName,
      statusLabel: STATUS_META[(statusRow?.status ?? "DRAFT") as RequestStatus]?.label ?? "-",
      detailUrl: `${appUrl}/requests/${request.id}`,
      heading,
      message: note ? `${heading}. Catatan admin: ${note}` : heading,
    });
  }
}

export type ListFilters = {
  q?: string;
  status?: string[];
  requestType?: string;
  userId?: string;
  scope?: "own" | "all";
  departmentId?: string;
  from?: string;
  to?: string;
  roomId?: string;
  page?: number;
  pageSize?: number;
  sort?: "newest" | "oldest" | "activity_date";
};

export async function listRequests(filters: ListFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, filters.pageSize ?? 10));
  const conditions = [];

  if (filters.scope === "own" && filters.userId) {
    conditions.push(eq(requests.userId, filters.userId));
  }
  if (filters.status && filters.status.length > 0) {
    conditions.push(inArray(requests.status, filters.status));
  }
  if (filters.requestType) conditions.push(eq(requests.requestType, filters.requestType));
  if (filters.departmentId) conditions.push(eq(requests.departmentId, filters.departmentId));
  if (filters.from) conditions.push(gte(requests.createdAt, new Date(`${filters.from}T00:00:00+07:00`)));
  if (filters.to) conditions.push(lte(requests.createdAt, new Date(`${filters.to}T23:59:59+07:00`)));
  if (filters.q) {
    const like = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(requests.registrationNumber, like),
        ilike(requests.proposerName, like),
        sql`EXISTS (SELECT 1 FROM activities a WHERE a.request_id = ${requests.id} AND a.name ILIKE ${like})`,
      ),
    );
  }
  if (filters.roomId) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM room_bookings rb WHERE rb.request_id = ${requests.id} AND rb.room_id = ${filters.roomId})`,
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const order =
    filters.sort === "oldest"
      ? asc(requests.createdAt)
      : filters.sort === "activity_date"
        ? desc(sql`COALESCE((SELECT a.start_date FROM activities a WHERE a.request_id = ${requests.id}), '1970-01-01')`)
        : desc(requests.createdAt);

  const rows = await db
    .select({
      request: requests,
      activity: activities,
      proposer: { fullName: users.fullName, email: users.email },
      department: { name: sql<string | null>`(SELECT d.name FROM departments d WHERE d.id = ${requests.departmentId})` },
      bookingCount: sql<number>`(SELECT COUNT(*)::int FROM room_bookings rb WHERE rb.request_id = ${requests.id})`,
    })
    .from(requests)
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .leftJoin(users, eq(users.id, requests.userId))
    .where(where)
    .orderBy(order)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const [countRow] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .where(where);

  return {
    items: rows.map((r) => ({
      id: r.request.id,
      registrationNumber: r.request.registrationNumber,
      requestType: r.request.requestType,
      status: r.request.status,
      activityName: r.activity?.name ?? "Peminjaman Ruangan",
      activityType: r.activity?.activityType ?? null,
      startDate: r.activity?.startDate ?? null,
      startTime: r.activity?.startTime ?? null,
      endTime: r.activity?.endTime ?? null,
      participantCount: r.activity?.participantCount ?? 0,
      proposerName: r.request.proposerName ?? r.proposer?.fullName ?? "-",
      proposerEmail: r.proposer?.email ?? null,
      departmentName: r.department?.name ?? null,
      bookingCount: Number(r.bookingCount ?? 0),
      createdAt: r.request.createdAt,
      submittedAt: r.request.submittedAt,
      updatedAt: r.request.updatedAt,
      revisionNote: r.request.revisionNote,
    })),
    total: Number(countRow?.total ?? 0),
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(Number(countRow?.total ?? 0) / pageSize)),
  };
}

/** Menghitung ringkasan status untuk dashboard. */
export async function statusSummary(userId?: string) {
  const condition = userId ? eq(requests.userId, userId) : undefined;
  const rows = await db
    .select({ status: requests.status, total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .where(condition)
    .groupBy(requests.status);
  return rows;
}

export async function upcomingRequests(userId?: string, limit = 5) {
  const today = sql`CURRENT_DATE`;
  const condition = userId
    ? and(eq(requests.userId, userId), gte(activities.startDate, today))
    : gte(activities.startDate, today);
  return db
    .select({
      requestId: requests.id,
      registrationNumber: requests.registrationNumber,
      status: requests.status,
      name: activities.name,
      startDate: activities.startDate,
      startTime: activities.startTime,
      endTime: activities.endTime,
      proposerName: requests.proposerName,
    })
    .from(requests)
    .innerJoin(activities, eq(activities.requestId, requests.id))
    .where(and(condition, isNull(requests.cancelledAt)))
    .orderBy(asc(activities.startDate), asc(activities.startTime))
    .limit(limit);
}
