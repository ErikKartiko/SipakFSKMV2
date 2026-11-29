import type { NextRequest } from "next/server";
import { ApiError, ok, parseBody, requireAuth, requireRole, toErrorResponse } from "@/lib/api";
import { isAdminRole, requestMeta } from "@/lib/auth/session";
import { createRequest, listRequests } from "@/services/requests.service";
import { requestPayloadSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const scopeParam = sp.get("scope") ?? "own";
    const admin = isAdminRole(user);
    const scope = scopeParam === "all" && admin ? "all" : scopeParam === "all" ? "own" : "own";
    if (scopeParam === "all" && !admin) {
      throw new ApiError(403, "Hanya administrator yang dapat melihat seluruh pengajuan");
    }

    const result = await listRequests({
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ? sp.get("status")!.split(",").filter(Boolean) : undefined,
      requestType: sp.get("requestType") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      roomId: sp.get("roomId") ?? undefined,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 10),
      sort: (sp.get("sort") as "newest" | "oldest" | "activity_date") ?? "newest",
      scope,
      userId: user.id,
    });

    return ok(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"]);
    const payload = await parseBody(requestPayloadSchema, req);
    const meta = await requestMeta();
    const created = await createRequest(user, payload, meta);

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "api.request.create",
      entityType: "request",
      entityId: created.id,
      description: `Draft pengajuan ${payload.requestType} dibuat melalui API`,
      ipAddress: meta.ipAddress ?? null,
    });

    return ok({ ...created, message: "Draft pengajuan berhasil disimpan" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
