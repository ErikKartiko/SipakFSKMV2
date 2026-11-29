import type { NextRequest } from "next/server";
import { ApiError, requireRole, toErrorResponse } from "@/lib/api";
import { buildReport, REPORT_COLUMNS, REPORT_TYPES, type ReportType } from "@/services/report-definitions";
import { reportQuerySchema } from "@/lib/validations";
import { buildExcel, buildPdf } from "@/services/export.service";
import { logActivity } from "@/lib/audit";
import { formatTanggal } from "@/lib/utils";

export const dynamic = "force-dynamic";

const REPORT_ROLES = ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"] as const;

/**
 * GET /api/v1/reports/export?type=activities&format=xlsx|pdf&from=&to=...
 * Menghasilkan berkas Excel (ExcelJS) atau PDF (PDFKit).
 */
export async function GET(req: NextRequest) {
  try {
    const user = await requireRole([...REPORT_ROLES]);
    const sp = req.nextUrl.searchParams;
    const type = (sp.get("type") ?? "activities") as ReportType;
    const format = (sp.get("format") ?? "xlsx") as "xlsx" | "pdf";

    if (!(type in REPORT_TYPES)) throw new ApiError(400, `Jenis laporan tidak dikenal: ${type}`);
    if (format !== "xlsx" && format !== "pdf") throw new ApiError(400, "Format ekspor harus xlsx atau pdf");

    const filters = reportQuerySchema.parse(Object.fromEntries(sp.entries()));
    const report = await buildReport(type, filters);
    const columns = REPORT_COLUMNS[type];
    const rows = report.rows as Record<string, unknown>[];
    const period = `${formatTanggal(report.from)} — ${formatTanggal(report.to)}`;

    const meta = {
      title: REPORT_TYPES[type].title,
      subtitle: REPORT_TYPES[type].description,
      period,
      generatedBy: user.fullName,
      filters: describeFilters(filters),
    };

    const buffer = format === "xlsx" ? await buildExcel(meta, columns, rows) : await buildPdf(meta, columns, rows);
    const filename = `SIPAK-${type}-${report.from}-${report.to}.${format}`;

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "report.export",
      entityType: "report",
      description: `Mengekspor laporan ${REPORT_TYPES[type].title} ke format ${format.toUpperCase()} (${rows.length} baris)`,
      metadata: { type, format, period, rows: rows.length },
    });

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

function describeFilters(f: Record<string, unknown>): string {
  const parts: string[] = [];
  if (f.year) parts.push(`tahun ${f.year}`);
  if (f.month) parts.push(`bulan ${f.month}`);
  if (f.from && f.to) parts.push(`${f.from} s.d. ${f.to}`);
  if (f.activityType) parts.push(`jenis ${f.activityType}`);
  if (f.status) parts.push(`status ${f.status}`);
  if (f.roomId) parts.push("ruangan tertentu");
  if (f.fundingSource) parts.push(`sumber dana ${f.fundingSource}`);
  return parts.length ? parts.join(", ") : "tanpa filter tambahan";
}
