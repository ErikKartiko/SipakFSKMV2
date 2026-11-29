import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { roomBlackoutDates, rooms } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { blackoutSchema } from "@/lib/validations";
import { getRoomBlackouts } from "@/services/rooms.service";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Jadwal pemeliharaan / pemblokiran ruangan oleh admin sarana. */
export async function GET() {
  try {
    return ok({ items: await getRoomBlackouts() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
    const body = await parseBody(blackoutSchema, req);

    if (body.roomId) {
      const [room] = await db.select({ name: rooms.name }).from(rooms).where(eq(rooms.id, body.roomId)).limit(1);
      if (!room) throw new ApiError(404, "Ruangan tidak ditemukan");
    }

    const [blackout] = await db
      .insert(roomBlackoutDates)
      .values({
        roomId: body.roomId || null,
        blackoutDate: body.blackoutDate,
        startTime: body.startTime,
        endTime: body.endTime,
        reason: body.reason,
        createdById: user.id,
      })
      .returning();

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "blackout.create",
      entityType: "room_blackout",
      entityId: blackout.id,
      description: `Memblokir jadwal ${blackout.blackoutDate} ${blackout.startTime}-${blackout.endTime}: ${blackout.reason}`,
    });

    return ok({ blackout, message: "Jadwal pemblokiran/pemeliharaan berhasil ditambahkan" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Parameter id wajib diisi");
    const deleted = await db.delete(roomBlackoutDates).where(and(eq(roomBlackoutDates.id, id))).returning();
    if (deleted.length === 0) throw new ApiError(404, "Jadwal pemblokiran tidak ditemukan");

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "blackout.delete",
      entityType: "room_blackout",
      entityId: id,
      description: "Menghapus jadwal pemblokiran ruangan",
    });
    return ok({ message: "Jadwal pemblokiran berhasil dihapus" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
