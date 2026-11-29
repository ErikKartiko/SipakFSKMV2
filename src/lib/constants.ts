/**
 * Konstanta domain SIPAK FASILKOM.
 * Seluruh label menggunakan Bahasa Indonesia.
 */

export const APP_NAME = "SIPAK FASILKOM";
export const APP_NAME_LONG =
  "Sistem Informasi Pengajuan Kegiatan dan Peminjaman Sarana";
export const FACULTY = "Fakultas Ilmu Komputer";
export const UNIVERSITY = "Universitas Jember";

export const ROLES = [
  { code: "STUDENT", name: "Mahasiswa", description: "Mahasiswa aktif FASILKOM UNEJ" },
  { code: "LECTURER", name: "Dosen", description: "Dosen FASILKOM UNEJ" },
  { code: "ADMIN", name: "Administrator", description: "Administrator fakultas yang memverifikasi dan menyetujui pengajuan" },
  { code: "FACILITY_ADMIN", name: "Admin Sarana", description: "Pengelola gedung, ruangan, dan jadwal sarana" },
  { code: "ACTIVITY_ADMIN", name: "Admin Kegiatan", description: "Pengelola kelengkapan kegiatan, dokumen, dan penugasan" },
  { code: "LEADERSHIP", name: "Pimpinan", description: "Dekanat dan pimpinan fakultas untuk monitoring" },
  { code: "SUPER_ADMIN", name: "Super Admin", description: "Akses penuh termasuk manajemen pengguna dan konfigurasi sistem" },
] as const;

export type RoleCode = (typeof ROLES)[number]["code"];

export const ADMIN_ROLES: RoleCode[] = [
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "SUPER_ADMIN",
];

export const REQUEST_TYPES = [
  {
    code: "EVENT_ONLY",
    name: "Pengajuan Kegiatan Saja",
    short: "Kegiatan",
    description: "Kegiatan yang tidak membutuhkan peminjaman ruangan fakultas.",
  },
  {
    code: "ROOM_ONLY",
    name: "Peminjaman Ruangan Saja",
    short: "Ruangan",
    description: "Peminjaman ruangan tanpa membuat pengajuan kegiatan terpisah.",
  },
  {
    code: "EVENT_AND_ROOM",
    name: "Pengajuan Kegiatan dan Peminjaman Ruangan",
    short: "Kegiatan + Ruangan",
    description: "Pengajuan kegiatan yang sekaligus membutuhkan fasilitas ruangan.",
  },
] as const;

export type RequestTypeCode = (typeof REQUEST_TYPES)[number]["code"];

export const ACTIVITY_TYPES = [
  "RAPAT",
  "SEMINAR",
  "WORKSHOP",
  "PELATIHAN",
  "KULIAH_UMUM",
  "KOMPETISI",
  "KEGIATAN_MAHASISWA",
  "KEGIATAN_PENELITIAN",
  "KEGIATAN_PENGABDIAN",
  "KEGIATAN_FAKULTAS",
  "LAINNYA",
] as const;

export const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  RAPAT: "Rapat",
  SEMINAR: "Seminar",
  WORKSHOP: "Workshop",
  PELATIHAN: "Pelatihan",
  KULIAH_UMUM: "Kuliah Umum",
  KOMPETISI: "Kompetisi",
  KEGIATAN_MAHASISWA: "Kegiatan Mahasiswa",
  KEGIATAN_PENELITIAN: "Kegiatan Penelitian",
  KEGIATAN_PENGABDIAN: "Kegiatan Pengabdian",
  KEGIATAN_FAKULTAS: "Kegiatan Fakultas",
  LAINNYA: "Kegiatan Lainnya",
};

export const SPEAKER_STATUSES = [
  { code: "CONFIRMED", label: "Sudah Konfirmasi" },
  { code: "TENTATIVE", label: "Tentatif / Menunggu" },
  { code: "NOT_YET", label: "Belum Konfirmasi" },
  { code: "NOT_REQUIRED", label: "Tidak Memerlukan Narasumber" },
] as const;

export const FUND_STATUSES = [
  { code: "UNKNOWN", label: "Belum Diketahui" },
  { code: "AVAILABLE", label: "Tersedia" },
  { code: "NOT_AVAILABLE", label: "Belum Tersedia" },
  { code: "WAITING_CONFIRMATION", label: "Menunggu Konfirmasi" },
  { code: "APPROVED", label: "Disetujui" },
] as const;

export const FUNDING_SOURCES = [
  "DIPA FAKULTAS",
  "BOPTN",
  "RKAT PROGRAM STUDI",
  "SPONSOR",
  "MANDIRI / SWADAYA",
  "HIBAH PENELITIAN",
  "HIBAH PENGABDIAN",
  "LAINNYA",
] as const;

export const REQUIREMENT_TYPES = [
  { code: "KONSUMSI", label: "Konsumsi" },
  { code: "TRANSPORTASI", label: "Transportasi" },
  { code: "NARASUMBER", label: "Narasumber" },
  { code: "MODERATOR", label: "Moderator" },
  { code: "FASILITATOR", label: "Fasilitator" },
  { code: "PERALATAN", label: "Peralatan" },
  { code: "ALAT_BAHAN", label: "Alat dan Bahan" },
  { code: "LABORATORIUM", label: "Laboratorium" },
  { code: "DOKUMENTASI", label: "Dokumentasi" },
  { code: "PUBLIKASI", label: "Publikasi" },
  { code: "LAINNYA", label: "Lainnya" },
] as const;

export type RequirementTypeCode = (typeof REQUIREMENT_TYPES)[number]["code"];

export const DOCUMENT_TYPES = [
  { code: "PROPOSAL", label: "Proposal" },
  { code: "TOR", label: "TOR (Term of Reference)" },
  { code: "RUNDOWN", label: "Rundown Acara" },
  { code: "SURAT_PENDUKUNG", label: "Surat Pendukung" },
  { code: "SURAT_UNDANGAN", label: "Surat Undangan" },
  { code: "SURAT_TUGAS_NARASUMBER", label: "Surat Tugas Narasumber" },
  { code: "SURAT_TUGAS_PANITIA", label: "Surat Tugas Panitia" },
  { code: "SURAT_TUGAS_PESERTA", label: "Surat Tugas Peserta" },
  { code: "SPPD", label: "SPPD" },
  { code: "DAFTAR_HADIR", label: "Daftar Hadir" },
  { code: "MOM", label: "Notulen (MOM)" },
  { code: "LAPORAN_KEGIATAN", label: "Laporan Kegiatan" },
  { code: "DOKUMENTASI", label: "Dokumentasi" },
  { code: "LAINNYA", label: "Dokumen Lainnya" },
] as const;

export const ROOM_TYPES = [
  { code: "CLASSROOM", label: "Ruang Kelas" },
  { code: "LABORATORY", label: "Laboratorium" },
  { code: "AUDITORIUM", label: "Auditorium" },
  { code: "MEETING", label: "Ruang Rapat" },
  { code: "OFFICE", label: "Ruang Kantor" },
  { code: "SPECIAL", label: "Fasilitas Khusus" },
  { code: "OTHER", label: "Lainnya" },
] as const;

export const TASK_TYPES = [
  "MEMERIKSA_TOR",
  "MENGELOLA_SURAT_UNDANGAN",
  "MEMBUAT_SURAT_TUGAS",
  "MENETAPKAN_PANITIA",
  "MENGELOLA_KEBUTUHAN_RUANGAN",
  "MENGELOLA_KONSUMSI",
  "MENGELOLA_TRANSPORTASI",
  "MENYIAPKAN_DAFTAR_HADIR",
  "MEMERIKSA_LAPORAN",
  "LAINNYA",
] as const;

export const TASK_TYPE_LABELS: Record<string, string> = {
  MEMERIKSA_TOR: "Memeriksa TOR",
  MENGELOLA_SURAT_UNDANGAN: "Mengelola Surat Undangan",
  MEMBUAT_SURAT_TUGAS: "Membuat Surat Tugas",
  MENETAPKAN_PANITIA: "Menetapkan Panitia",
  MENGELOLA_KEBUTUHAN_RUANGAN: "Mengelola Kebutuhan Ruangan",
  MENGELOLA_KONSUMSI: "Mengelola Konsumsi",
  MENGELOLA_TRANSPORTASI: "Mengelola Transportasi",
  MENYIAPKAN_DAFTAR_HADIR: "Menyiapkan Daftar Hadir",
  MEMERIKSA_LAPORAN: "Memeriksa Laporan",
  LAINNYA: "Lainnya",
};

export const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/zip",
];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const STORAGE_DIR = "storage/documents";
