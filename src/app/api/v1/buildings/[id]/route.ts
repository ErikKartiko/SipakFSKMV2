import { eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { buildings, rooms } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { buildingSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const [building] = await db.select().from(buildings).where(eq(buildings.id, id)).limit(1);
    if (!building) throw new ApiError(404, "Gedung tidak ditemukan");
    const buildingRooms = await db.select().from(rooms).where(eq(rooms.buildingId, id));
    return ok({ building, rooms: buildingRooms });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const body = await parseBody(buildingSchema, req);
    const [updated] = await db.update(buildings).set({ ...body, updatedAt: new Date() }).where(eq(buildings.id, id)).returning();
    if (!updated) throw new ApiError(404, "Gedung tidak ditemukan");
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "building.update",
      entityType: "building",
      entityId: id,
      description: `Memperbarui gedung ${updated.name}`,
    });
    return ok({ building: updated, message: "Gedung berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const [countRow] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(rooms)
      .where(eq(rooms.buildingId, id));
    if (Number(countRow?.total ?? 0) > 0) {
      throw new ApiError(409, "Gedung masih memiliki ruangan. Nonaktifkan atau pindahkan ruangan terlebih dahulu.");
    }
    await db.delete(buildings).where(eq(buildings.id, id));
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "building.delete",
      entityType: "building",
      entityId: id,
      description: "Menghapus gedung",
    });
    return ok({ message: "Gedung berhasil dihapus" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
