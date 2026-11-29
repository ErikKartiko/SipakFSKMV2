import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { ApiError, ok, parseBody, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { getRequestDetail, updateRequest, assertCanView } from "@/services/requests.service";
import { requestPayloadSchema } from "@/lib/validations";
import { EDITABLE_BY_OWNER, type RequestStatus } from "@/lib/workflows/status";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const detail = await getRequestDetail(id);
    assertCanView(user, detail.request, isAdminRole(user));
    return ok(detail);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const payload = await parseBody(requestPayloadSchema, req);
    const result = await updateRequest(user, id, payload, isAdminRole(user));
    return ok({ ...result, message: "Perubahan pengajuan berhasil disimpan" });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const [request] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!request) throw new ApiError(404, "Pengajuan tidak ditemukan");
    if (request.userId !== user.id && !isAdminRole(user)) {
      throw new ApiError(403, "Anda tidak berhak menghapus pengajuan ini");
    }
    if (request.status !== "DRAFT" && !EDITABLE_BY_OWNER.includes(request.status as RequestStatus)) {
      throw new ApiError(409, "Hanya draft yang dapat dihapus permanen");
    }
    await db.delete(requests).where(eq(requests.id, id));
    return ok({ message: "Draft pengajuan berhasil dihapus" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
