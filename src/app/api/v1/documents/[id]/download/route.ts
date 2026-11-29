import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { documents, requests } from "@/db/schema";
import { ApiError, toErrorResponse } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { readStoredFile, verifySignedToken } from "@/lib/storage";
import { logActivity } from "@/lib/audit";
import { isAdminRole } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Unduhan dokumen privat. Diizinkan bila:
 * 1. Membawa signed token yang valid dan belum kedaluwarsa, ATAU
 * 2. Pengguna terautentikasi dengan hak akses (pemilik pengajuan / admin).
 */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const [document] = await db
      .select({ document: documents, request: requests })
      .from(documents)
      .leftJoin(requests, eq(requests.id, documents.requestId))
      .where(eq(documents.id, id))
      .limit(1);

    if (!document) throw new ApiError(404, "Dokumen tidak ditemukan");

    const token = req.nextUrl.searchParams.get("token");
    const signed = token ? verifySignedToken(token) : null;
    let authorized = Boolean(signed && signed.documentId === id);
    let actorName = "Tautan bertanda tangan";

    if (!authorized) {
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "Anda harus masuk untuk mengunduh dokumen");
      const isOwner = document.request?.userId === user.id;
      authorized = isOwner || isAdminRole(user);
      actorName = user.fullName;
      if (!authorized) throw new ApiError(403, "Anda tidak berhak mengunduh dokumen ini");
    }

    const buffer = readStoredFile(document.document.filePath);
    if (!buffer) throw new ApiError(410, "Berkas fisik dokumen tidak tersedia di penyimpanan");

    await logActivity({
      actorName,
      action: "document.download",
      entityType: "document",
      entityId: id,
      description: `Mengunduh dokumen ${document.document.documentType} "${document.document.title}" v${document.document.version}`,
    });

    const disposition = req.nextUrl.searchParams.get("inline") === "true" ? "inline" : "attachment";

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": document.document.mimeType ?? "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${encodeURIComponent(document.document.fileName)}"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
