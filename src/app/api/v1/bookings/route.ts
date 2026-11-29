import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { buildings, requests, roomBookings, rooms } from "@/db/schema";
import { ApiError, ok, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { createRequest, submitRequest } from "@/services/requests.service";
import { bookingInputSchema, proposerSchema } from "@/lib/validations";
import { z } from "zod";
import { todayInJakarta } from "@/lib/utils";

export const dynamic = "force-dynamic";

const standaloneBookingSchema = z.object({
  bookings: z.array(bookingInputSchema).min(1, "Pilih minimal satu ruangan").max(10),
  purpose: z.string().trim().min(3, "Tujuan penggunaan wajib diisi").max(300),
  participantCount: z.coerce.number().int().min(1).max(20000).default(1),
  proposer: proposerSchema.optional(),
  exceptionReason: z.string().trim().max(1000).optional().or(z.literal("")),
});

/** GET daftar pemesanan (admin: seluruhnya, pengguna: miliknya). */
export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const scope = sp.get("scope") === "all" && isAdminRole(user) ? "all" : "own";
    const from = sp.get("from") ?? todayInJakarta();
    const to = sp.get("to") ?? undefined;

    const conditions = [
      gte(roomBookings.bookingDate, from),
      inArray(roomBookings.status, ["PENDING", "APPROVED"]),
    ];
    if (to) conditions.push(lte(roomBookings.bookingDate, to));
    if (sp.get("roomId")) conditions.push(eq(roomBookings.roomId, sp.get("roomId")!));
    if (scope === "own") conditions.push(eq(requests.userId, user.id));

    const rows = await db
      .select({
        id: roomBookings.id,
        bookingDate: roomBookings.bookingDate,
        startTime: roomBookings.startTime,
        endTime: roomBookings.endTime,
        status: roomBookings.status,
        purpose: roomBookings.purpose,
        participantCount: roomBookings.participantCount,
        roomName: rooms.name,
        buildingName: buildings.name,
        requestId: requests.id,
        registrationNumber: requests.registrationNumber,
        requestStatus: requests.status,
        proposerName: requests.proposerName,
      })
      .from(roomBookings)
      .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
      .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
      .innerJoin(requests, eq(requests.id, roomBookings.requestId))
      .where(and(...conditions))
      .orderBy(asc(roomBookings.bookingDate), asc(roomBookings.startTime))
      .limit(500);

    return ok({ items: rows, scope });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * POST pemesanan ruangan berdiri sendiri (ROOM_ONLY).
 * Dibuat sebagai draft lalu langsung dikirim agar melewati validasi aturan bisnis
 * dan exclusion constraint basis data.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = standaloneBookingSchema.parse(await req.json());

    const first = body.bookings[0];
    const [room] = await db.select().from(rooms).where(eq(rooms.id, first.roomId)).limit(1);
    if (!room) throw new ApiError(404, "Ruangan tidak ditemukan");

    const payload = {
      requestType: "ROOM_ONLY" as const,
      proposer: body.proposer ?? {
        proposerName: user.fullName,
        proposerNipNim: user.nipNim ?? "",
        proposerEmail: user.email,
        proposerPhone: user.phone ?? "",
        programStudi: user.departmentName ?? "",
        unitOrganization: "",
        responsibleName: user.fullName,
        responsibleContact: user.phone ?? "",
      },
      activity: {
        name: body.purpose,
        activityType: "LAINNYA",
        organizer: "",
        description: body.purpose,
        objectives: "",
        targetParticipants: "",
        participantCount: body.participantCount,
        speakerName: "",
        speakerInstitution: "",
        speakerStatus: "NOT_REQUIRED" as const,
        speakerHonorarium: 0,
        notes: "",
        picName: user.fullName,
        picPhone: user.phone ?? "",
      },
      schedule: {
        startDate: first.bookingDate,
        endDate: body.bookings[body.bookings.length - 1].bookingDate,
        startTime: first.startTime,
        endTime: first.endTime,
        prepDate: "",
        facilityDate: first.bookingDate,
        facilityStart: first.startTime,
        facilityEnd: first.endTime,
        scheduleNotes: body.purpose,
      },
      bookings: body.bookings.map((b) => ({
        ...b,
        participantCount: b.participantCount || body.participantCount,
        purpose: b.purpose || body.purpose,
      })),
      budget: null,
      requirements: [],
      exceptionReason: body.exceptionReason ?? "",
    };

    const created = await createRequest(user, payload);

    try {
      const submitted = await submitRequest(user, created.id, { exceptionReason: body.exceptionReason });
      return ok(
        {
          requestId: created.id,
          registrationNumber: submitted.registrationNumber,
          issues: submitted.issues,
          message: "Peminjaman ruangan berhasil diajukan",
        },
        201,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        return ok({
          requestId: created.id,
          saved: "DRAFT",
          issues: error.details,
          message: "Peminjaman tersimpan sebagai draft karena belum memenuhi ketentuan sistem",
        }, 201);
      }
      throw error;
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
