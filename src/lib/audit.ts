import { db } from "@/db";
import { activityLogs, approvals } from "@/db/schema";

export type LogInput = {
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

/** Rekam jejak (audit trail) seluruh aktivitas penting sistem. */
export async function logActivity(input: LogInput): Promise<void> {
  try {
    await db.insert(activityLogs).values({
      actorId: input.actorId ?? null,
      actorName: input.actorName ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      description: input.description ?? null,
      metadata: input.metadata ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent?.slice(0, 400) ?? null,
    });
  } catch (error) {
    console.error("[audit] gagal mencatat aktivitas", error);
  }
}

export type ApprovalInput = {
  requestId: string;
  stage: string;
  action: string;
  statusBefore?: string | null;
  statusAfter?: string | null;
  actorId?: string | null;
  actorName?: string | null;
  notes?: string | null;
};

/**
 * Mencatat setiap tindakan persetujuan/verifikasi beserta nama admin, waktu,
 * tindakan, catatan, status sebelum dan status sesudah.
 */
export async function recordApproval(input: ApprovalInput): Promise<void> {
  await db.insert(approvals).values({
    requestId: input.requestId,
    stage: input.stage,
    action: input.action,
    statusBefore: input.statusBefore ?? null,
    statusAfter: input.statusAfter ?? null,
    actorId: input.actorId ?? null,
    actorName: input.actorName ?? null,
    notes: input.notes ?? null,
  });

  await logActivity({
    actorId: input.actorId ?? null,
    actorName: input.actorName ?? null,
    action: `${input.stage}:${input.action}`,
    entityType: "request",
    entityId: input.requestId,
    description: `${input.action} — ${input.statusBefore ?? "-"} → ${input.statusAfter ?? "-"}`,
    metadata: { stage: input.stage, notes: input.notes ?? null },
  });
}
