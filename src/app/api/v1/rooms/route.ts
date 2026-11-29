import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { listRooms } from "@/services/rooms.service";
import { roomSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await listRooms({
      buildingId: sp.get("buildingId") ?? undefined,
      floor: sp.get("floor") ? Number(sp.get("floor")) : undefined,
      roomType: sp.get("roomType") ?? undefined,
      status: sp.get("status") ?? undefined,
      minCapacity: sp.get("minCapacity") ? Number(sp.get("minCapacity")) : undefined,
      q: sp.get("q") ?? undefined,
    });
    return ok({ items: data });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
    const body = await parseBody(roomSchema, req);

    const [existing] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.code, body.code)).limit(1);
    if (existing) throw new ApiError(409, `Kode ruangan ${body.code} sudah digunakan`);

    const [room] = await db.insert(rooms).values(body).returning();

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "room.create",
      entityType: "room",
      entityId: room.id,
      description: `Menambah ruangan ${room.name} (${room.code}) kapasitas ${room.capacity}`,
    });

    return ok({ room, message: "Ruangan berhasil ditambahkan" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
