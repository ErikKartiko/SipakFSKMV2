import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { ApiError, ok, requireRole, toErrorResponse } from "@/lib/api";
import { adminAction, type AdminAction } from "@/services/requests.service";
import { setBookingStatus } from "@/services/rooms.service";
import { adminActionSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";
import { ALL_STATUSES, canTransition, type RequestStatus } from "@/lib/workflows/status";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; action: string }> };

const WORKFLOW_ACTIONS: AdminAction[] = [
  "verify",
  "revision",
  "approve",
  "reject",
  "start",
  "complete",
  "request_report",
  "close",
  "status",
];

const ACTION_ROLES = ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"] as const;

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id, action } = await ctx.params;
    const user = await requireRole([...ACTION_ROLES]);
    const body = await req.json().catch(() => ({}));

    if (action === "booking") {
      const parsed = adminActionSchema.parse(body ?? {});
      if (!parsed.bookingId) throw new ApiError(400, "bookingId wajib diisi");
      const [booking] = await db
        .select({ requestId: requests.id })
        .from(requests)
        .where(eq(requests.id, id))
        .limit(1);
      if (!booking) throw new ApiError(404, "Pengajuan tidak ditemukan");

      const onlyFacility = ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"];
      if (!user.roles.some((r) => onlyFacility.includes(r))) {
        throw new ApiError(403, "Hanya admin sarana yang dapat memverifikasi pemesanan ruangan");
      }

      const result = await setBookingStatus(
        user,
        parsed.bookingId,
        parsed.approved === false ? "REJECTED" : "APPROVED",
        parsed.notes,
      );
      return ok({ ...result, message: parsed.approved === false ? "Pemesanan ruangan ditolak" : "Pemesanan ruangan disetujui" });
    }

    if (action === "exception") {
      const parsed = adminActionSchema.parse(body ?? {});
      if (!parsed.notes || parsed.notes.trim().length < 5) {
        throw new ApiError(400, "Alasan pengecualian wajib dicatat (minimal 5 karakter)");
      }
      await db
        .update(requests)
        .set({
          exceptionReason: parsed.notes,
          exceptionApprovedById: user.id,
          exceptionApprovedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(requests.id, id));
      await logActivity({
        actorId: user.id,
        actorName: user.fullName,
        action: "request.grant_exception",
        entityType: "request",
        entityId: id,
        description: `Pengecualian aturan diberikan: ${parsed.notes}`,
      });
      return ok({ message: "Pengecualian dicatat pada pengajuan" });
    }

    if (WORKFLOW_ACTIONS.includes(action as AdminAction)) {
      const parsed = adminActionSchema.parse(body ?? {});
      if (action === "status") {
        const target = parsed.status as RequestStatus | undefined;
        if (!target || !ALL_STATUSES.includes(target)) {
          throw new ApiError(400, "Status tujuan tidak valid");
        }
      }
      const result = await adminAction(user, id, action as AdminAction, {
        notes: parsed.notes,
        status: parsed.status,
        approvedAmount: parsed.approvedAmount,
        fundStatus: parsed.fundStatus,
      });
      return ok({ ...result, message: `Status pengajuan diperbarui menjadi ${result.status}` });
    }

    throw new ApiError(404, "Endpoint tidak ditemukan");
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id, action } = await ctx.params;
    await requireRole([...ACTION_ROLES]);
    if (action === "transitions") {
      const [request] = await db.select({ status: requests.status }).from(requests).where(eq(requests.id, id)).limit(1);
      if (!request) throw new ApiError(404, "Pengajuan tidak ditemukan");
      const allowed = ALL_STATUSES.filter((s) => canTransition(request.status as RequestStatus, s));
      return ok({ current: request.status, allowed });
    }
    throw new ApiError(404, "Endpoint tidak ditemukan");
  } catch (error) {
    return toErrorResponse(error);
  }
}
