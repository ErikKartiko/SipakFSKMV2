import type { ExportColumn } from "@/services/export.service";
import {
  reportActivities,
  reportBudget,
  reportDocuments,
  reportRequirements,
  reportRooms,
  reportTasks,
  REPORT_STATUS_LABELS,
  type ReportFilters,
} from "@/services/stats.service";
import { ACTIVITY_TYPE_LABELS, TASK_TYPE_LABELS } from "@/lib/constants";

export type ReportType = "activities" | "rooms" | "budget" | "requirements" | "documents" | "tasks";

export const REPORT_TYPES: Record<ReportType, { title: string; description: string }> = {
  activities: { title: "Rekap Kegiatan", description: "Rekapitulasi pengajuan dan pelaksanaan kegiatan fakultas" },
  rooms: { title: "Rekap Peminjaman Ruangan", description: "Rekapitulasi penggunaan ruangan dan jadwal peminjaman" },
  budget: { title: "Rekap Anggaran", description: "Rekapitulasi estimasi, pengajuan, persetujuan, dan realisasi anggaran" },
  requirements: { title: "Rekap Kebutuhan Kegiatan", description: "Rekapitulasi konsumsi, transportasi, peralatan, dan kebutuhan lain" },
  documents: { title: "Rekap Dokumen", description: "Rekapitulasi dokumen kegiatan beserta versinya" },
  tasks: { title: "Rekap Pekerjaan Administrasi", description: "Rekapitulasi penugasan internal dan status penyelesaiannya" },
};

export async function buildReport(type: ReportType, filters: ReportFilters) {
  switch (type) {
    case "activities": {
      const { rows, from, to } = await reportActivities(filters);
      return {
        meta: REPORT_TYPES.activities.title,
        from,
        to,
        rows: rows.map((r) => ({
          ...r,
          statusLabel: REPORT_STATUS_LABELS[r.status] ?? r.status,
          activityTypeLabel: ACTIVITY_TYPE_LABELS[r.activityType ?? ""] ?? r.activityType ?? "-",
        })),
      };
    }
    case "rooms": {
      const { rows, from, to } = await reportRooms(filters);
      return {
        meta: REPORT_TYPES.rooms.title,
        from,
        to,
        rows: rows.map((r) => ({ ...r, statusLabel: bookingLabel(r.status) })),
      };
    }
    case "budget": {
      const { rows, totals, from, to } = await reportBudget(filters);
      return {
        meta: REPORT_TYPES.budget.title,
        from,
        to,
        totals,
        rows: rows.map((r) => ({
          ...r,
          statusLabel: REPORT_STATUS_LABELS[r.status] ?? r.status,
          activityTypeLabel: ACTIVITY_TYPE_LABELS[r.activityType] ?? r.activityType,
        })),
      };
    }
    case "requirements": {
      const { rows, from, to } = await reportRequirements(filters);
      return { meta: REPORT_TYPES.requirements.title, from, to, rows };
    }
    case "documents": {
      const { rows, from, to } = await reportDocuments(filters);
      return { meta: REPORT_TYPES.documents.title, from, to, rows };
    }
    case "tasks": {
      const { rows, from, to } = await reportTasks(filters);
      return {
        meta: REPORT_TYPES.tasks.title,
        from,
        to,
        rows: rows.map((r) => ({ ...r, taskTypeLabel: TASK_TYPE_LABELS[r.taskType] ?? r.taskType })),
      };
    }
    default:
      throw new Error(`Jenis laporan tidak dikenal: ${type}`);
  }
}

function bookingLabel(status: string) {
  const map: Record<string, string> = {
    PENDING: "Menunggu Verifikasi",
    APPROVED: "Disetujui",
    REJECTED: "Ditolak",
    CANCELLED: "Dibatalkan",
  };
  return map[status] ?? status;
}

export const REPORT_COLUMNS: Record<ReportType, ExportColumn[]> = {
  activities: [
    { key: "registrationNumber", header: "No. Pengajuan", width: 16 },
    { key: "name", header: "Nama Kegiatan", width: 32 },
    { key: "activityTypeLabel", header: "Jenis", width: 16 },
    { key: "startDate", header: "Tanggal", width: 12, format: "date" },
    { key: "startTime", header: "Jam", width: 8 },
    { key: "participantCount", header: "Peserta", width: 9, format: "number" },
    { key: "proposerName", header: "Pengusul", width: 18 },
    { key: "programStudi", header: "Prodi/Unit", width: 18 },
    { key: "roomNames", header: "Ruangan", width: 20 },
    { key: "fundingSource", header: "Sumber Dana", width: 16 },
    { key: "requestedAmount", header: "Diajukan", width: 14, format: "currency" },
    { key: "approvedAmount", header: "Disetujui", width: 14, format: "currency" },
    { key: "statusLabel", header: "Status", width: 16 },
  ],
  rooms: [
    { key: "bookingDate", header: "Tanggal", width: 12, format: "date" },
    { key: "startTime", header: "Mulai", width: 8 },
    { key: "endTime", header: "Selesai", width: 8 },
    { key: "buildingName", header: "Gedung", width: 18 },
    { key: "roomName", header: "Ruangan", width: 22 },
    { key: "capacity", header: "Kapasitas", width: 10, format: "number" },
    { key: "participantCount", header: "Peserta", width: 10, format: "number" },
    { key: "purpose", header: "Tujuan Penggunaan", width: 30 },
    { key: "registrationNumber", header: "No. Pengajuan", width: 16 },
    { key: "proposerName", header: "Peminjam", width: 18 },
    { key: "statusLabel", header: "Status", width: 16 },
  ],
  budget: [
    { key: "registrationNumber", header: "No. Pengajuan", width: 16 },
    { key: "name", header: "Nama Kegiatan", width: 30 },
    { key: "activityTypeLabel", header: "Jenis", width: 16 },
    { key: "startDate", header: "Tanggal", width: 12, format: "date" },
    { key: "proposerName", header: "Pengusul", width: 18 },
    { key: "programStudi", header: "Prodi/Unit", width: 18 },
    { key: "fundingSource", header: "Sumber Dana", width: 18 },
    { key: "fundStatus", header: "Status Dana", width: 16 },
    { key: "estimatedAmount", header: "Estimasi", width: 14, format: "currency" },
    { key: "requestedAmount", header: "Diajukan", width: 14, format: "currency" },
    { key: "approvedAmount", header: "Disetujui", width: 14, format: "currency" },
    { key: "realizedAmount", header: "Realisasi", width: 14, format: "currency" },
    { key: "statusLabel", header: "Status Pengajuan", width: 16 },
  ],
  requirements: [
    { key: "registrationNumber", header: "No. Pengajuan", width: 16 },
    { key: "name", header: "Nama Kegiatan", width: 30 },
    { key: "startDate", header: "Tanggal", width: 12, format: "date" },
    { key: "requirementType", header: "Jenis Kebutuhan", width: 18 },
    { key: "quantity", header: "Jumlah", width: 10, format: "number" },
    { key: "unit", header: "Satuan", width: 10 },
    { key: "status", header: "Status", width: 14 },
    { key: "notes", header: "Catatan", width: 28 },
  ],
  documents: [
    { key: "registrationNumber", header: "No. Pengajuan", width: 16 },
    { key: "activityName", header: "Nama Kegiatan", width: 28 },
    { key: "documentType", header: "Jenis Dokumen", width: 18 },
    { key: "title", header: "Judul", width: 26 },
    { key: "version", header: "Versi", width: 8, format: "number" },
    { key: "isCurrent", header: "Aktif", width: 8 },
    { key: "sizeBytes", header: "Ukuran (byte)", width: 12, format: "number" },
    { key: "uploader", header: "Pengunggah", width: 18 },
    { key: "createdAt", header: "Diunggah", width: 12, format: "date" },
  ],
  tasks: [
    { key: "title", header: "Nama Tugas", width: 30 },
    { key: "taskTypeLabel", header: "Jenis Tugas", width: 22 },
    { key: "assignee", header: "PIC", width: 18 },
    { key: "dueDate", header: "Tenggat", width: 12, format: "date" },
    { key: "status", header: "Status", width: 14 },
    { key: "priority", header: "Prioritas", width: 12 },
    { key: "registrationNumber", header: "No. Pengajuan", width: 16 },
    { key: "activityName", header: "Kegiatan", width: 26 },
    { key: "completedAt", header: "Selesai", width: 12, format: "date" },
  ],
};
