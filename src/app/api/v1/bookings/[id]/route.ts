import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { requests, roomBookings, rooms } from "@/db/schema";
import { ApiError, ok, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { findBookingConflicts } from "@/lib/workflows/business-rules";
import { jakartaToUtc } from "@/lib/utils";
import { logActivity } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const updateSchema = z.object({
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  participantCount: z.coerce.number().int().min(0).max(20000).optional(),
  purpose: z.string().trim().max(500).optional(),
  facilitiesNeeded: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const [row] = await db
      .select({ booking: roomBookings, room: rooms, request: requests })
      .from(roomBookings)
      .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
      .innerJoin(requests, eq(requests.id, roomBookings.requestId))
      .where(eq(roomBookings.id, id))
      .limit(1);
    if (!row) throw new ApiError(404, "Pemesanan tidak ditemukan");
    if (!isAdminRole(user) && row.request.userId !== user.id) {
      throw new ApiError(403, "Anda tidak berhak melihat pemesanan ini");
    }
    return ok(row);
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT perubahan jadwal pemesanan — diperiksa ulang terhadap bentrok & kapasitas. */
export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const body = updateSchema.parse(await req.json());

    const [row] = await db
      .select({ booking: roomBookings, room: rooms, request: requests })
      .from(roomBookings)
      .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
      .innerJoin(requests, eq(requests.id, roomBookings.requestId))
      .where(eq(roomBookings.id, id))
      .limit(1);
    if (!row) throw new ApiError(404, "Pemesanan tidak ditemukan");

    const editableStatuses = ["DRAFT", "REVISION_REQUIRED"];
    if (!isAdminRole(user)) {
      if (row.request.userId !== user.id) throw new ApiError(403, "Anda tidak berhak mengubah pemesanan ini");
      if (!editableStatuses.includes(row.request.status)) {
        throw new ApiError(409, "Jadwal hanya dapat diubah saat draft atau masa revisi. Hubungi admin untuk perubahan jadwal.");
      }
    }

    const bookingDate = body.bookingDate ?? String(row.booking.bookingDate).slice(0, 10);
    const startTime = body.startTime ?? String(row.booking.startTime).slice(0, 5);
    const endTime = body.endTime ?? String(row.booking.endTime).slice(0, 5);
    const participantCount = body.participantCount ?? row.booking.participantCount;

    if (participantCount > row.room.capacity) {
      throw new ApiError(
        409,
        `Jumlah peserta (${participantCount}) melebihi kapasitas ${row.room.name} (${row.room.capacity} orang)`,
      );
    }

    const conflicts = await findBookingConflicts(row.booking.roomId, bookingDate, startTime, endTime, row.request.id);
    if (conflicts.length > 0) {
      throw new ApiError(
        409,
        `Jadwal bentrok dengan pemesanan ${conflicts[0].registrationNumber ?? "lain"} pada ${conflicts[0].startTime}-${conflicts[0].endTime}`,
      );
    }

    const [updated] = await db
      .update(roomBookings)
      .set({
        bookingDate,
        startTime,
        endTime,
        startsAt: jakartaToUtc(bookingDate, startTime),
        endsAt: jakartaToUtc(bookingDate, endTime),
        participantCount,
        purpose: body.purpose ?? row.booking.purpose,
        facilitiesNeeded: body.facilitiesNeeded ?? row.booking.facilitiesNeeded,
        notes: body.notes ?? row.booking.notes,
        updatedAt: new Date(),
      })
      .where(and(eq(roomBookings.id, id)))
      .returning();

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "booking.update",
      entityType: "room_booking",
      entityId: id,
      description: `Mengubah jadwal pemesanan ${row.room.name} menjadi ${bookingDate} ${startTime}-${endTime}`,
    });

    return ok({ booking: updated, message: "Jadwal pemesanan berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
