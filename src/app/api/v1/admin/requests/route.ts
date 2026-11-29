import type { NextRequest } from "next/server";
import { ok, requireRole, toErrorResponse } from "@/lib/api";
import { listRequests } from "@/services/requests.service";

export const dynamic = "force-dynamic";

const ADMIN_ROLES = ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"] as const;

export async function GET(req: NextRequest) {
  try {
    await requireRole([...ADMIN_ROLES]);
    const sp = req.nextUrl.searchParams;

    const result = await listRequests({
      scope: "all",
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ? sp.get("status")!.split(",").filter(Boolean) : undefined,
      requestType: sp.get("requestType") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      roomId: sp.get("roomId") ?? undefined,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 20),
      sort: (sp.get("sort") as "newest" | "oldest" | "activity_date") ?? "newest",
    });

    return ok(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
