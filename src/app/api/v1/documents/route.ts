import { and, desc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { documents, requests, users } from "@/db/schema";
import { ApiError, ok, requireAuth, requireRole, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Daftar dokumen milik pengguna (admin: seluruh dokumen). */
export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const admin = isAdminRole(user);
    const sp = req.nextUrl.searchParams;
    const scope = sp.get("scope") === "all" && admin ? "all" : "own";
    const type = sp.get("documentType");

    const conditions = [];
    if (scope === "own") conditions.push(eq(requests.userId, user.id));
    if (type) conditions.push(eq(documents.documentType, type));

    const items = await db
      .select({
        id: documents.id,
        title: documents.title,
        documentType: documents.documentType,
        fileName: documents.fileName,
        sizeBytes: documents.sizeBytes,
        version: documents.version,
        isCurrent: documents.isCurrent,
        createdAt: documents.createdAt,
        requestId: documents.requestId,
        registrationNumber: requests.registrationNumber,
        activityName: sql<string | null>`(SELECT a.name FROM activities a WHERE a.request_id = ${requests.id} LIMIT 1)`,
        uploader: users.fullName,
      })
      .from(documents)
      .leftJoin(requests, eq(requests.id, documents.requestId))
      .leftJoin(users, eq(users.id, documents.uploadedById))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(documents.createdAt))
      .limit(300);

    const types = await db.selectDistinct({ type: documents.documentType }).from(documents);

    return ok({ items, scope, documentTypes: types.map((t) => t.type) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Parameter id wajib diisi");

    const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!doc) throw new ApiError(404, "Dokumen tidak ditemukan");

    // Soft delete: berkas tetap tersimpan untuk keperluan audit & versioning
    await db.update(documents).set({ isCurrent: false, note: `Dinonaktifkan oleh ${user.fullName}` }).where(eq(documents.id, id));

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "document.deactivate",
      entityType: "document",
      entityId: id,
      description: `Menonaktifkan dokumen ${doc.documentType} "${doc.title}" v${doc.version}`,
    });

    return ok({ message: "Dokumen dinonaktifkan (berkas fisik tetap tersimpan untuk audit)" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
