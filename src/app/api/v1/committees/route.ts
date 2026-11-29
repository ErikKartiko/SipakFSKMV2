import { and, desc, eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { committeeMembers, committees, requests } from "@/db/schema";
import { ApiError, ok, parseBody, requireAuth, requireRole, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { committeeSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const admin = isAdminRole(user);
    const requestId = req.nextUrl.searchParams.get("requestId");

    const conditions = [];
    if (requestId) conditions.push(eq(committees.requestId, requestId));
    if (!admin) conditions.push(eq(requests.userId, user.id));

    const rows = await db
      .select({
        id: committees.id,
        name: committees.name,
        description: committees.description,
        createdAt: committees.createdAt,
        requestId: committees.requestId,
        registrationNumber: requests.registrationNumber,
        requestStatus: requests.status,
        activityName: requests.adminNote,
      })
      .from(committees)
      .innerJoin(requests, eq(requests.id, committees.requestId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(committees.createdAt))
      .limit(200);

    const ids = rows.map((r) => r.id);
    const members = ids.length
      ? await db.select().from(committeeMembers).where(inArray(committeeMembers.committeeId, ids))
      : [];

    return ok({
      items: rows.map((r) => ({ ...r, members: members.filter((m) => m.committeeId === r.id) })),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await parseBody(committeeSchema, req);

    const [request] = await db.select().from(requests).where(eq(requests.id, body.requestId)).limit(1);
    if (!request) throw new ApiError(404, "Pengajuan tidak ditemukan");
    if (!isAdminRole(user) && request.userId !== user.id) {
      throw new ApiError(403, "Anda tidak berhak mengelola panitia pengajuan ini");
    }

    const [committee] = await db
      .insert(committees)
      .values({
        requestId: body.requestId,
        name: body.name,
        description: body.description || null,
        createdById: user.id,
      })
      .returning();

    for (const member of body.members) {
      await db.insert(committeeMembers).values({
        committeeId: committee.id,
        name: member.name,
        nipNim: member.nipNim || null,
        position: member.position || null,
        email: member.email || null,
        phone: member.phone || null,
        userId: member.userId ?? null,
      });
    }

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "committee.create",
      entityType: "committee",
      entityId: committee.id,
      description: `Menetapkan panitia "${committee.name}" dengan ${body.members.length} anggota`,
    });

    return ok({ committee, message: "Panitia berhasil ditetapkan" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Parameter id wajib diisi");
    await db.delete(committees).where(eq(committees.id, id));
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "committee.delete",
      entityType: "committee",
      entityId: id,
      description: "Menghapus data panitia",
    });
    return ok({ message: "Panitia berhasil dihapus" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
