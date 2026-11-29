import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { roomBookings, rooms } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { getRoomDetail } from "@/services/rooms.service";
import { roomSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const detail = await getRoomDetail(id);
    const bookings = await db
      .select()
      .from(roomBookings)
      .where(eq(roomBookings.roomId, id))
      .orderBy(roomBookings.bookingDate);
    return ok({ ...detail, recentBookings: bookings.slice(0, 50) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const body = await parseBody(roomSchema, req);

    const [existing] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
    if (!existing) throw new ApiError(404, "Ruangan tidak ditemukan");

    const [updated] = await db
      .update(rooms)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(rooms.id, id))
      .returning();

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "room.update",
      entityType: "room",
      entityId: id,
      description: `Memperbarui data ruangan ${updated.name}`,
      metadata: { before: existing.status, after: updated.status },
    });

    return ok({ room: updated, message: "Data ruangan berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const [existing] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
    if (!existing) throw new ApiError(404, "Ruangan tidak ditemukan");

    // Soft delete: riwayat peminjaman tetap terjaga
    const [updated] = await db
      .update(rooms)
      .set({ status: "INACTIVE", updatedAt: new Date() })
      .where(eq(rooms.id, id))
      .returning();

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "room.deactivate",
      entityType: "room",
      entityId: id,
      description: `Menonaktifkan ruangan ${updated.name}`,
    });

    return ok({ room: updated, message: "Ruangan dinonaktifkan (riwayat peminjaman tetap tersimpan)" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
