import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  budgets,
  buildings,
  documents,
  internalTasks,
  notifications,
  requests,
  roomBookings,
  rooms,
  users,
} from "@/db/schema";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";
import type { RequestStatus } from "@/lib/workflows/status";

export type ReportFilters = {
  from?: string;
  to?: string;
  year?: number;
  month?: number;
  activityType?: string;
  departmentId?: string;
  proposerId?: string;
  roomId?: string;
  buildingId?: string;
  status?: string;
  fundingSource?: string;
  requestType?: string;
};

function dateBounds(f: ReportFilters): { from: string; to: string } {
  const now = new Date();
  const year = f.year ?? now.getFullYear();
  const from =
    f.from ??
    (f.month
      ? `${year}-${String(f.month).padStart(2, "0")}-01`
      : `${year}-01-01`);
  let to = f.to;
  if (!to) {
    if (f.month) {
      const endDay = new Date(Date.UTC(year, f.month, 0)).getUTCDate();
      to = `${year}-${String(f.month).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;
    } else {
      to = `${year}-12-31`;
    }
  }
  return { from, to };
}

function requestConditions(f: ReportFilters, dateColumn = activities.startDate) {
  const { from, to } = dateBounds(f);
  const conditions = [sql`${dateColumn} IS NULL OR (${dateColumn} >= ${from} AND ${dateColumn} <= ${to})`];
  if (f.activityType) conditions.push(eq(activities.activityType, f.activityType));
  if (f.departmentId) conditions.push(eq(requests.departmentId, f.departmentId));
  if (f.proposerId) conditions.push(eq(requests.userId, f.proposerId));
  if (f.status) conditions.push(eq(requests.status, f.status));
  if (f.requestType) conditions.push(eq(requests.requestType, f.requestType));
  return { conditions, from, to };
}

/* ------------------------------- Dashboard ------------------------------- */

export async function getUserDashboardStats(userId: string) {
  const base = eq(requests.userId, userId);
  const grouped = await db
    .select({ status: requests.status, total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .where(base)
    .groupBy(requests.status);

  const counts = grouped.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = r.total;
    return acc;
  }, {});

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const pending =
    (counts.SUBMITTED ?? 0) +
    (counts.ADMIN_REVIEW ?? 0) +
    (counts.VERIFIED ?? 0) +
    (counts.WAITING_BUDGET ?? 0) +
    (counts.WAITING_ROOM ?? 0);

  const [unread] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));

  const [drafts] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .where(and(base, eq(requests.status, "DRAFT")));

  return {
    total,
    pending,
    approved: (counts.APPROVED ?? 0) + (counts.READY ?? 0),
    revision: counts.REVISION_REQUIRED ?? 0,
    rejected: (counts.REJECTED ?? 0) + (counts.CANCELLED ?? 0),
    completed: (counts.COMPLETED ?? 0) + (counts.CLOSED ?? 0),
    inProgress: counts.IN_PROGRESS ?? 0,
    drafts: Number(drafts?.total ?? 0),
    unreadNotifications: Number(unread?.total ?? 0),
    byStatus: counts,
  };
}

export async function getAdminDashboardStats() {
  const grouped = await db
    .select({ status: requests.status, total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .groupBy(requests.status);
  const counts = grouped.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = r.total;
    return acc;
  }, {});

  const [pendingBookings] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(roomBookings)
    .where(eq(roomBookings.status, "PENDING"));

  const [openTasks] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(internalTasks)
    .where(inArray(internalTasks.status, ["PENDING", "IN_PROGRESS"]));

  const [waitingReport] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .where(inArray(requests.status, ["REPORT_PENDING", "COMPLETED"]));

  const [totalRooms] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(rooms);
  const [totalUsers] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(users)
    .where(eq(users.status, "ACTIVE"));

  return {
    totalRequests: Object.values(counts).reduce((a, b) => a + b, 0),
    waitingVerification: (counts.SUBMITTED ?? 0) + (counts.ADMIN_REVIEW ?? 0),
    waitingBudget: counts.WAITING_BUDGET ?? 0,
    waitingRoom: counts.WAITING_ROOM ?? 0,
    revision: counts.REVISION_REQUIRED ?? 0,
    approved: (counts.APPROVED ?? 0) + (counts.READY ?? 0) + (counts.IN_PROGRESS ?? 0),
    completed: (counts.COMPLETED ?? 0) + (counts.CLOSED ?? 0),
    rejected: counts.REJECTED ?? 0,
    cancelled: counts.CANCELLED ?? 0,
    pendingBookings: Number(pendingBookings?.total ?? 0),
    openTasks: Number(openTasks?.total ?? 0),
    waitingReport: Number(waitingReport?.total ?? 0),
    totalRooms: Number(totalRooms?.total ?? 0),
    totalUsers: Number(totalUsers?.total ?? 0),
    byStatus: counts,
  };
}

export async function getLeadershipStats(f: ReportFilters = {}) {
  const { from, to } = dateBounds(f);

  const [summary] = await db
    .select({
      totalRequests: sql<number>`COUNT(*)::int`,
      totalActivities: sql<number>`COUNT(*) FILTER (WHERE ${requests.requestType} <> 'ROOM_ONLY')::int`,
      approved: sql<number>`COUNT(*) FILTER (WHERE ${requests.status} IN ('APPROVED','READY','IN_PROGRESS','COMPLETED','CLOSED'))::int`,
      pending: sql<number>`COUNT(*) FILTER (WHERE ${requests.status} IN ('SUBMITTED','ADMIN_REVIEW','VERIFIED','WAITING_BUDGET','WAITING_ROOM'))::int`,
      problem: sql<number>`COUNT(*) FILTER (WHERE ${requests.status} IN ('REVISION_REQUIRED','REJECTED'))::int`,
      completed: sql<number>`COUNT(*) FILTER (WHERE ${requests.status} IN ('COMPLETED','CLOSED'))::int`,
    })
    .from(requests)
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .where(sql`${activities.startDate} IS NULL OR (${activities.startDate} >= ${from} AND ${activities.startDate} <= ${to})`);

  const budgetRows = await db
    .select({
      totalEstimated: sql<number>`COALESCE(SUM(${budgets.estimatedAmount}),0)::numeric`,
      totalRequested: sql<number>`COALESCE(SUM(${budgets.requestedAmount}),0)::numeric`,
      totalApproved: sql<number>`COALESCE(SUM(${budgets.approvedAmount}),0)::numeric`,
      totalRealized: sql<number>`COALESCE(SUM(${budgets.realizedAmount}),0)::numeric`,
    })
    .from(budgets)
    .innerJoin(requests, eq(requests.id, budgets.requestId))
    .innerJoin(activities, eq(activities.requestId, requests.id))
    .where(sql`${activities.startDate} >= ${from} AND ${activities.startDate} <= ${to}`);

  const monthly = await db
    .select({
      month: sql<string>`TO_CHAR(${activities.startDate}, 'YYYY-MM')`,
      total: sql<number>`COUNT(*)::int`,
      budget: sql<number>`COALESCE(SUM(${budgets.approvedAmount}),0)::numeric`,
    })
    .from(requests)
    .innerJoin(activities, eq(activities.requestId, requests.id))
    .leftJoin(budgets, eq(budgets.requestId, requests.id))
    .where(sql`${activities.startDate} >= ${from} AND ${activities.startDate} <= ${to}`)
    .groupBy(sql`TO_CHAR(${activities.startDate}, 'YYYY-MM')`)
    .orderBy(sql`TO_CHAR(${activities.startDate}, 'YYYY-MM')`);

  const byType = await db
    .select({ activityType: activities.activityType, total: sql<number>`COUNT(*)::int` })
    .from(requests)
    .innerJoin(activities, eq(activities.requestId, requests.id))
    .where(sql`${activities.startDate} >= ${from} AND ${activities.startDate} <= ${to}`)
    .groupBy(activities.activityType);

  const roomUsage = await db
    .select({
      roomName: rooms.name,
      buildingName: buildings.name,
      total: sql<number>`COUNT(*)::int`,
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
    .groupBy(rooms.name, buildings.name)
    .orderBy(desc(sql`COUNT(*)`))
    .limit(8);

  const [bookingTotal] = await db
    .select({ total: sql<number>`COUNT(*)::int` })
    .from(roomBookings)
    .where(and(gte(roomBookings.bookingDate, from), lte(roomBookings.bookingDate, to)));

  return {
    range: { from, to },
    summary: {
      totalRequests: Number(summary?.totalRequests ?? 0),
      totalActivities: Number(summary?.totalActivities ?? 0),
      approved: Number(summary?.approved ?? 0),
      pending: Number(summary?.pending ?? 0),
      problem: Number(summary?.problem ?? 0),
      completed: Number(summary?.completed ?? 0),
      totalBookings: Number(bookingTotal?.total ?? 0),
    },
    budget: {
      estimated: Number(budgetRows[0]?.totalEstimated ?? 0),
      requested: Number(budgetRows[0]?.totalRequested ?? 0),
      approved: Number(budgetRows[0]?.totalApproved ?? 0),
      realized: Number(budgetRows[0]?.totalRealized ?? 0),
    },
    monthly: monthly.map((m) => ({ month: m.month, total: m.total, budget: Number(m.budget) })),
    byType: byType.map((t) => ({
      type: t.activityType,
      label: ACTIVITY_TYPE_LABELS[t.activityType] ?? t.activityType,
      total: t.total,
    })),
    roomUsage: roomUsage.map((r) => ({ ...r })),
  };
}

/* --------------------------------- Laporan -------------------------------- */

export async function reportActivities(f: ReportFilters) {
  const { conditions, from, to } = requestConditions(f);
  const rows = await db
    .select({
      registrationNumber: requests.registrationNumber,
      requestType: requests.requestType,
      status: requests.status,
      name: activities.name,
      activityType: activities.activityType,
      organizer: activities.organizer,
      startDate: activities.startDate,
      endDate: activities.endDate,
      startTime: activities.startTime,
      endTime: activities.endTime,
      participantCount: activities.participantCount,
      proposerName: requests.proposerName,
      programStudi: requests.programStudi,
      unitOrganization: requests.unitOrganization,
      fundingSource: budgets.fundingSource,
      fundStatus: budgets.fundStatus,
      estimatedAmount: budgets.estimatedAmount,
      requestedAmount: budgets.requestedAmount,
      approvedAmount: budgets.approvedAmount,
      realizedAmount: budgets.realizedAmount,
      documentCount: sql<number>`(SELECT COUNT(*)::int FROM documents d WHERE d.request_id = ${requests.id})`,
      roomNames: sql<string | null>`(SELECT STRING_AGG(DISTINCT r.name, ', ') FROM room_bookings rb JOIN rooms r ON r.id = rb.room_id WHERE rb.request_id = ${requests.id})`,
      submittedAt: requests.submittedAt,
      approvedAt: requests.approvedAt,
    })
    .from(requests)
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .leftJoin(budgets, eq(budgets.requestId, requests.id))
    .where(and(...conditions))
    .orderBy(desc(activities.startDate));

  return { rows, from, to };
}

export async function reportRooms(f: ReportFilters) {
  const { from, to } = dateBounds(f);
  const conditions = [
    gte(roomBookings.bookingDate, from),
    lte(roomBookings.bookingDate, to),
  ];
  if (f.roomId) conditions.push(eq(roomBookings.roomId, f.roomId));
  if (f.buildingId) conditions.push(eq(rooms.buildingId, f.buildingId));
  if (f.status) conditions.push(eq(roomBookings.status, f.status));

  const rows = await db
    .select({
      bookingDate: roomBookings.bookingDate,
      startTime: roomBookings.startTime,
      endTime: roomBookings.endTime,
      roomName: rooms.name,
      roomCode: rooms.code,
      capacity: rooms.capacity,
      buildingName: buildings.name,
      status: roomBookings.status,
      purpose: roomBookings.purpose,
      participantCount: roomBookings.participantCount,
      registrationNumber: requests.registrationNumber,
      proposerName: requests.proposerName,
      requestStatus: requests.status,
      requestId: requests.id,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .innerJoin(requests, eq(requests.id, roomBookings.requestId))
    .where(and(...conditions))
    .orderBy(desc(roomBookings.bookingDate), desc(roomBookings.startTime));

  return { rows, from, to };
}

export async function reportBudget(f: ReportFilters) {
  const { from, to } = dateBounds(f);
  const conditions = [sql`${activities.startDate} >= ${from}`, sql`${activities.startDate} <= ${to}`];
  if (f.fundingSource) conditions.push(eq(budgets.fundingSource, f.fundingSource));
  if (f.departmentId) conditions.push(eq(requests.departmentId, f.departmentId));
  if (f.status) conditions.push(eq(requests.status, f.status));

  const rows = await db
    .select({
      requestId: requests.id,
      registrationNumber: requests.registrationNumber,
      name: activities.name,
      activityType: activities.activityType,
      startDate: activities.startDate,
      status: requests.status,
      proposerName: requests.proposerName,
      programStudi: requests.programStudi,
      fundingSource: budgets.fundingSource,
      fundStatus: budgets.fundStatus,
      estimatedAmount: budgets.estimatedAmount,
      requestedAmount: budgets.requestedAmount,
      approvedAmount: budgets.approvedAmount,
      realizedAmount: budgets.realizedAmount,
      notes: budgets.notes,
    })
    .from(budgets)
    .innerJoin(requests, eq(requests.id, budgets.requestId))
    .innerJoin(activities, eq(activities.requestId, requests.id))
    .where(and(...conditions))
    .orderBy(desc(activities.startDate));

  const totals = rows.reduce(
    (acc, r) => ({
      estimated: acc.estimated + Number(r.estimatedAmount ?? 0),
      requested: acc.requested + Number(r.requestedAmount ?? 0),
      approved: acc.approved + Number(r.approvedAmount ?? 0),
      realized: acc.realized + Number(r.realizedAmount ?? 0),
    }),
    { estimated: 0, requested: 0, approved: 0, realized: 0 },
  );

  return { rows, totals, from, to };
}

export async function reportRequirements(f: ReportFilters) {
  const { from, to } = dateBounds(f);
  const rows = await db
    .select({
      registrationNumber: requests.registrationNumber,
      name: activities.name,
      startDate: activities.startDate,
      requirementType: sql<string>`ar.requirement_type`,
      quantity: sql<number>`ar.quantity`,
      unit: sql<string | null>`ar.unit`,
      status: sql<string>`ar.status`,
      notes: sql<string | null>`ar.notes`,
      details: sql<unknown>`ar.details`,
    })
    .from(sql`activity_requirements ar`)
    .innerJoin(requests, eq(requests.id, sql`ar.request_id`))
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .where(sql`(${activities.startDate} >= ${from} AND ${activities.startDate} <= ${to})`)
    .orderBy(desc(activities.startDate));
  return { rows, from, to };
}

export async function reportDocuments(f: ReportFilters) {
  const { from, to } = dateBounds(f);
  const rows = await db
    .select({
      title: documents.title,
      documentType: documents.documentType,
      fileName: documents.fileName,
      version: documents.version,
      isCurrent: documents.isCurrent,
      sizeBytes: documents.sizeBytes,
      createdAt: documents.createdAt,
      registrationNumber: requests.registrationNumber,
      activityName: activities.name,
      uploader: users.fullName,
    })
    .from(documents)
    .leftJoin(requests, eq(requests.id, documents.requestId))
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .leftJoin(users, eq(users.id, documents.uploadedById))
    .where(and(gte(documents.createdAt, new Date(`${from}T00:00:00+07:00`)), lte(documents.createdAt, new Date(`${to}T23:59:59+07:00`))))
    .orderBy(desc(documents.createdAt));
  return { rows, from, to };
}

export async function reportTasks(f: ReportFilters) {
  const { from, to } = dateBounds(f);
  const rows = await db
    .select({
      title: internalTasks.title,
      taskType: internalTasks.taskType,
      status: internalTasks.status,
      priority: internalTasks.priority,
      dueDate: internalTasks.dueDate,
      assignee: users.fullName,
      registrationNumber: requests.registrationNumber,
      activityName: activities.name,
      createdAt: internalTasks.createdAt,
      completedAt: internalTasks.completedAt,
    })
    .from(internalTasks)
    .leftJoin(users, eq(users.id, internalTasks.assigneeId))
    .leftJoin(requests, eq(requests.id, internalTasks.requestId))
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .where(
      and(
        gte(internalTasks.createdAt, new Date(`${from}T00:00:00+07:00`)),
        lte(internalTasks.createdAt, new Date(`${to}T23:59:59+07:00`)),
      ),
    )
    .orderBy(desc(internalTasks.createdAt));
  return { rows, from, to };
}

export const REPORT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Terkirim",
  ADMIN_REVIEW: "Pemeriksaan Admin",
  REVISION_REQUIRED: "Perlu Revisi",
  VERIFIED: "Terverifikasi",
  WAITING_BUDGET: "Menunggu Anggaran",
  WAITING_ROOM: "Menunggu Ruangan",
  APPROVED: "Disetujui",
  READY: "Siap Pelaksanaan",
  IN_PROGRESS: "Sedang Berlangsung",
  COMPLETED: "Selesai",
  REPORT_PENDING: "Menunggu Laporan",
  CLOSED: "Ditutup",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
};

export type { RequestStatus };
