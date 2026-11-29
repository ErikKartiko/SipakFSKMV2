import { and, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { requests, roomBookings } from "@/db/schema";
import { ApiError, ok, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { logActivity } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Pembatalan satu pemesanan ruangan — slot dilepaskan dengan aman. */
export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const body = z.object({ reason: z.string().trim().min(5, "Alasan pembatalan minimal 5 karakter") }).parse(await req.json().catch(() => ({})));

    const [row] = await db
      .select({ booking: roomBookings, request: requests })
      .from(roomBookings)
      .innerJoin(requests, eq(requests.id, roomBookings.requestId))
      .where(eq(roomBookings.id, id))
      .limit(1);

    if (!row) throw new ApiError(404, "Pemesanan tidak ditemukan");

    const isOwner = row.request.userId === user.id;
    const canCancelOwner = isOwner && ["PENDING"].includes(row.booking.status) && !["APPROVED", "READY", "IN_PROGRESS"].includes(row.request.status);
    if (!isAdminRole(user) && !canCancelOwner) {
      throw new ApiError(403, "Anda tidak berhak membatalkan pemesanan ini");
    }

    await db
      .update(roomBookings)
      .set({ status: "CANCELLED", cancelledAt: new Date(), notes: body.reason, updatedAt: new Date() })
      .where(and(eq(roomBookings.id, id)));

    const [remaining] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(roomBookings)
      .where(and(eq(roomBookings.requestId, row.request.id), eq(roomBookings.status, "PENDING")));

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "booking.cancel",
      entityType: "room_booking",
      entityId: id,
      description: `Membatalkan pemesanan ruangan: ${body.reason}`,
    });

    return ok({ message: "Pemesanan ruangan dibatalkan dan slot dilepaskan", remainingPending: Number(remaining?.total ?? 0) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
