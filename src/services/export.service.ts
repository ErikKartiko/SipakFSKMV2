import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { APP_NAME, FACULTY, UNIVERSITY } from "@/lib/constants";
import { formatRupiah, formatTanggal } from "@/lib/utils";

export type ExportColumn = { key: string; header: string; width?: number; format?: "date" | "currency" | "number" };
export type ExportMeta = {
  title: string;
  subtitle?: string;
  period?: string;
  generatedBy?: string;
  filters?: string;
};

/* ---------------------------------- Excel --------------------------------- */

export async function buildExcel(
  meta: ExportMeta,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = APP_NAME;
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Laporan", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  sheet.mergeCells(1, 1, 1, Math.max(columns.length, 2));
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `${meta.title.toUpperCase()} — ${APP_NAME}`;
  titleCell.font = { bold: true, size: 14, color: { argb: "FF0F2447" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  sheet.getRow(1).height = 24;

  sheet.mergeCells(2, 1, 2, Math.max(columns.length, 2));
  sheet.getCell(2, 1).value = `${FACULTY} ${UNIVERSITY}${meta.period ? ` · Periode: ${meta.period}` : ""}`;
  sheet.getCell(2, 1).font = { size: 10, italic: true, color: { argb: "FF475569" } };

  sheet.mergeCells(3, 1, 3, Math.max(columns.length, 2));
  sheet.getCell(3, 1).value = `Dicetak: ${formatTanggal(new Date())}${meta.generatedBy ? ` oleh ${meta.generatedBy}` : ""}${meta.filters ? ` · Filter: ${meta.filters}` : ""}`;
  sheet.getCell(3, 1).font = { size: 9, color: { argb: "FF64748B" } };

  const headerRow = sheet.getRow(4);
  headerRow.values = columns.map((c) => c.header);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16305C" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FF0F2447" } } };
  });
  headerRow.height = 22;

  columns.forEach((c, i) => {
    sheet.getColumn(i + 1).width = c.width ?? 18;
  });

  rows.forEach((row, index) => {
    const r = sheet.getRow(5 + index);
    r.values = columns.map((c) => {
      const value = row[c.key];
      if (value === null || value === undefined) return "";
      if (c.format === "date") return formatTanggal(value as string | Date);
      if (c.format === "currency") return Number(value ?? 0);
      if (c.format === "number") return Number(value ?? 0);
      return value as string | number | boolean;
    });
    columns.forEach((c, i) => {
      const cell = r.getCell(i + 1);
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = { bottom: { style: "hair", color: { argb: "FFE2E8F0" } } };
      if (c.format === "currency") cell.numFmt = '#,##0 "IDR"';
      if (c.format === "number") cell.numFmt = "#,##0";
    });
    if (index % 2 === 1) {
      r.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      });
    }
  });

  const totalRow = sheet.getRow(5 + rows.length);
  totalRow.getCell(1).value = `Total ${rows.length} baris data`;
  totalRow.getCell(1).font = { bold: true, italic: true };

  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data as unknown as ArrayBuffer);
}

/* ----------------------------------- PDF ---------------------------------- */

export async function buildPdf(
  meta: ExportMeta,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 32 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const finished = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const widths = normalizeWidths(columns, pageWidth);

  const drawHeader = () => {
    doc.rect(0, 0, doc.page.width, 62).fill("#0f2447");
    doc.fillColor("#ffffff").fontSize(15).font("Helvetica-Bold");
    doc.text(meta.title.toUpperCase(), doc.page.margins.left, 16, { width: pageWidth });
    doc.fontSize(9).font("Helvetica");
    doc.text(
      `${APP_NAME} · ${FACULTY} ${UNIVERSITY}${meta.period ? ` · Periode ${meta.period}` : ""}`,
      doc.page.margins.left,
      36,
      { width: pageWidth },
    );
    doc.text(
      `Dicetak ${formatTanggal(new Date())}${meta.generatedBy ? ` oleh ${meta.generatedBy}` : ""}`,
      doc.page.margins.left,
      48,
      { width: pageWidth },
    );
    doc.fillColor("#0f172a");
    doc.y = 78;
    drawTableHeader();
  };

  const drawTableHeader = () => {
    let x = doc.page.margins.left;
    const y = doc.y;
    doc.rect(x, y, pageWidth, 20).fill("#16305c");
    doc.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
    columns.forEach((c, i) => {
      doc.text(c.header.toUpperCase(), x + 4, y + 6, { width: widths[i] - 8, height: 12, lineBreak: false });
      x += widths[i];
    });
    doc.fillColor("#0f172a").font("Helvetica");
    doc.y = y + 20;
  };

  const rowHeight = (row: Record<string, unknown>) => {
    let lines = 1;
    columns.forEach((c, i) => {
      const text = cellText(row[c.key], c.format);
      const estimated = doc.fontSize(8).widthOfString(text);
      lines = Math.max(lines, Math.ceil(estimated / Math.max(widths[i] - 8, 10)));
    });
    return Math.min(48, 14 * lines + 4);
  };

  const drawTableHeaderRef = drawTableHeader;
  void drawTableHeaderRef;

  const drawRow = (row: Record<string, unknown>, index: number) => {
    const height = rowHeight(row);
    if (doc.y + height > doc.page.height - doc.page.margins.bottom - 24) {
      doc.addPage();
      drawHeader();
    }
    let x = doc.page.margins.left;
    const y = doc.y;
    if (index % 2 === 1) doc.rect(x, y, pageWidth, height).fill("#f8fafc");
    doc.fillColor("#0f172a").fontSize(8).font("Helvetica");
    columns.forEach((c, i) => {
      doc.text(cellText(row[c.key], c.format), x + 4, y + 4, {
        width: widths[i] - 8,
        height: height - 6,
        lineBreak: true,
        ellipsis: true,
      });
      x += widths[i];
    });
    doc.moveTo(doc.page.margins.left, y + height)
      .lineTo(doc.page.margins.left + pageWidth, y + height)
      .strokeColor("#e2e8f0")
      .lineWidth(0.5)
      .stroke();
    doc.y = y + height;
  };

  drawHeader();
  rows.forEach((row, index) => drawRow(row, index));

  doc.fontSize(8).fillColor("#64748b").font("Helvetica-Oblique");
  doc.text(
    `Total ${rows.length} baris. Dokumen dihasilkan otomatis oleh ${APP_NAME}.`,
    doc.page.margins.left,
    doc.y + 10,
    { width: pageWidth },
  );
  doc.end();

  return finished;
}

function cellText(value: unknown, format?: ExportColumn["format"]): string {
  if (value === null || value === undefined) return "-";
  if (format === "date") return formatTanggal(value as string | Date);
  if (format === "currency") return formatRupiah(Number(value ?? 0));
  if (format === "number") return new Intl.NumberFormat("id-ID").format(Number(value ?? 0));
  const text = String(value);
  return text.length > 200 ? `${text.slice(0, 200)}…` : text;
}

function normalizeWidths(columns: ExportColumn[], total: number): number[] {
  const weights = columns.map((c) => c.width ?? 18);
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map((w) => Math.max(40, Math.round((w / sum) * total)));
}
