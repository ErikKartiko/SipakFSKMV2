import type { NextRequest } from "next/server";
import { ok, requireRole, toErrorResponse } from "@/lib/api";
import { buildReport, REPORT_COLUMNS, REPORT_TYPES, type ReportType } from "@/services/report-definitions";
import { reportQuerySchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ type: string }> };

const REPORT_ROLES = ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"] as const;

/** GET /api/v1/reports/:type — data laporan dalam format JSON. */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    await requireRole([...REPORT_ROLES]);
    const { type } = await ctx.params;
    if (!(type in REPORT_TYPES)) {
      return ok({ error: `Jenis laporan tidak dikenal: ${type}`, available: Object.keys(REPORT_TYPES) });
    }

    const filters = reportQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
    const report = await buildReport(type as ReportType, filters);

    return ok({
      type,
      ...REPORT_TYPES[type as ReportType],
      columns: REPORT_COLUMNS[type as ReportType],
      period: `${report.from} s.d. ${report.to}`,
      totals: "totals" in report ? report.totals : undefined,
      rows: report.rows,
      count: report.rows.length,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
