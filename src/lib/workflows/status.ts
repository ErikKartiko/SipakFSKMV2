export type Tone = "slate" | "blue" | "amber" | "green" | "red" | "violet" | "cyan";

export type RequestStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "ADMIN_REVIEW"
  | "REVISION_REQUIRED"
  | "VERIFIED"
  | "WAITING_BUDGET"
  | "WAITING_ROOM"
  | "APPROVED"
  | "READY"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "REPORT_PENDING"
  | "CLOSED"
  | "REJECTED"
  | "CANCELLED";

export const STATUS_META: Record<RequestStatus, { label: string; tone: Tone; group: string }> = {
  DRAFT: { label: "Draft", tone: "slate", group: "Persiapan" },
  SUBMITTED: { label: "Terkirim", tone: "blue", group: "Menunggu" },
  ADMIN_REVIEW: { label: "Pemeriksaan Admin", tone: "blue", group: "Proses" },
  REVISION_REQUIRED: { label: "Perlu Revisi", tone: "amber", group: "Perlu Tindakan" },
  VERIFIED: { label: "Terverifikasi", tone: "cyan", group: "Proses" },
  WAITING_BUDGET: { label: "Menunggu Anggaran", tone: "amber", group: "Menunggu" },
  WAITING_ROOM: { label: "Menunggu Ruangan", tone: "amber", group: "Menunggu" },
  APPROVED: { label: "Disetujui", tone: "green", group: "Disetujui" },
  READY: { label: "Siap Pelaksanaan", tone: "green", group: "Disetujui" },
  IN_PROGRESS: { label: "Sedang Berlangsung", tone: "violet", group: "Pelaksanaan" },
  COMPLETED: { label: "Selesai", tone: "green", group: "Pelaksanaan" },
  REPORT_PENDING: { label: "Menunggu Laporan", tone: "amber", group: "Pelaporan" },
  CLOSED: { label: "Ditutup", tone: "slate", group: "Selesai" },
  REJECTED: { label: "Ditolak", tone: "red", group: "Selesai" },
  CANCELLED: { label: "Dibatalkan", tone: "red", group: "Selesai" },
};

export const ALL_STATUSES = Object.keys(STATUS_META) as RequestStatus[];

/** Status yang masih menahan slot ruangan sementara. */
export const SLOT_HOLDING_STATUSES: RequestStatus[] = [
  "SUBMITTED",
  "ADMIN_REVIEW",
  "VERIFIED",
  "WAITING_BUDGET",
  "WAITING_ROOM",
  "APPROVED",
  "READY",
  "IN_PROGRESS",
  "REVISION_REQUIRED",
];

export const BOOKING_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_META: Record<BookingStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Menunggu Verifikasi", tone: "amber" },
  APPROVED: { label: "Disetujui", tone: "green" },
  REJECTED: { label: "Ditolak", tone: "red" },
  CANCELLED: { label: "Dibatalkan", tone: "slate" },
};

export const FUND_STATUS_META: Record<string, { label: string; tone: Tone }> = {
  UNKNOWN: { label: "Belum Diketahui", tone: "slate" },
  AVAILABLE: { label: "Tersedia", tone: "green" },
  NOT_AVAILABLE: { label: "Belum Tersedia", tone: "red" },
  WAITING_CONFIRMATION: { label: "Menunggu Konfirmasi", tone: "amber" },
  APPROVED: { label: "Disetujui", tone: "green" },
};

export const TASK_STATUS_META: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Menunggu", tone: "amber" },
  IN_PROGRESS: { label: "Dikerjakan", tone: "blue" },
  COMPLETED: { label: "Selesai", tone: "green" },
  CANCELLED: { label: "Dibatalkan", tone: "slate" },
};

export const REQUIREMENT_STATUS_META: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Menunggu", tone: "amber" },
  READY: { label: "Siap", tone: "cyan" },
  FULFILLED: { label: "Terpenuhi", tone: "green" },
  REJECTED: { label: "Ditolak", tone: "red" },
};

/**
 * Peta transisi status yang diizinkan. Pemeriksaan dilakukan di server
 * sehingga pengguna tidak dapat melompati tahapan workflow.
 */
export const TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  DRAFT: ["SUBMITTED", "CANCELLED"],
  SUBMITTED: ["ADMIN_REVIEW", "REVISION_REQUIRED", "REJECTED", "CANCELLED"],
  ADMIN_REVIEW: ["REVISION_REQUIRED", "VERIFIED", "WAITING_BUDGET", "WAITING_ROOM", "APPROVED", "REJECTED"],
  REVISION_REQUIRED: ["SUBMITTED", "CANCELLED"],
  VERIFIED: ["WAITING_BUDGET", "WAITING_ROOM", "APPROVED", "REJECTED", "REVISION_REQUIRED"],
  WAITING_BUDGET: ["WAITING_ROOM", "APPROVED", "REJECTED", "REVISION_REQUIRED"],
  WAITING_ROOM: ["WAITING_BUDGET", "APPROVED", "REJECTED", "REVISION_REQUIRED"],
  APPROVED: ["READY", "IN_PROGRESS", "CANCELLED"],
  READY: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "REPORT_PENDING"],
  COMPLETED: ["REPORT_PENDING", "CLOSED"],
  REPORT_PENDING: ["CLOSED", "REVISION_REQUIRED"],
  CLOSED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransition(from: RequestStatus, to: RequestStatus): boolean {
  return (TRANSITIONS[from] ?? []).includes(to);
}

export function statusMeta(code?: string | null): { label: string; tone: Tone } {
  if (!code) return { label: "Tidak Diketahui", tone: "slate" };
  const meta = STATUS_META[code as RequestStatus];
  return meta ? { label: meta.label, tone: meta.tone } : { label: code, tone: "slate" };
}

/** Status yang dapat diedit oleh pengusul. */
export const EDITABLE_BY_OWNER: RequestStatus[] = ["DRAFT", "REVISION_REQUIRED"];

/** Status yang dapat dibatalkan oleh pengusul. */
export const CANCELLABLE_BY_OWNER: RequestStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "ADMIN_REVIEW",
  "REVISION_REQUIRED",
  "VERIFIED",
  "WAITING_BUDGET",
  "WAITING_ROOM",
];

/** Tahapan untuk timeline visual. */
export const TIMELINE_STAGES: { key: RequestStatus; label: string }[] = [
  { key: "DRAFT", label: "Penyusunan Draft" },
  { key: "SUBMITTED", label: "Pengajuan Terkirim" },
  { key: "ADMIN_REVIEW", label: "Pemeriksaan Admin" },
  { key: "VERIFIED", label: "Verifikasi" },
  { key: "APPROVED", label: "Persetujuan" },
  { key: "READY", label: "Persiapan Pelaksanaan" },
  { key: "IN_PROGRESS", label: "Pelaksanaan" },
  { key: "REPORT_PENDING", label: "Pelaporan" },
  { key: "CLOSED", label: "Selesai / Ditutup" },
];
