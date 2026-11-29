import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";

export type SystemSettings = {
  /** Minimal hari kerja pengajuan kegiatan yang memerlukan TOR. */
  leadTimeTorDays: number;
  /** Minimal hari kerja pengajuan rapat. */
  leadTimeMeetingDays: number;
  /** Minimal hari kerja pengajuan jenis lain. */
  leadTimeDefaultDays: number;
  /** Aktifkan pemeriksaan lead time saat submit. */
  enforceLeadTime: boolean;
  /** Aktifkan pemeriksaan kapasitas ruangan. */
  enforceRoomCapacity: boolean;
  /** Wajib melampirkan proposal/TOR untuk pengajuan kegiatan. */
  requireActivityDocument: boolean;
  /** Wajib panitia untuk kegiatan akhir pekan. */
  requireWeekendCommittee: boolean;
  /** Wajib PIC pelaporan bila kegiatan hari kerja tanpa panitia. */
  requirePicForWeekdayActivity: boolean;
  /** Domain email yang diizinkan untuk pendaftaran akun. */
  allowedEmailDomains: string[];
  /** Izinkan pendaftaran mandiri (bila false, akun dibuat Super Admin). */
  allowSelfRegistration: boolean;
  /** Wajib verifikasi email sebelum mengajukan. */
  requireEmailVerification: boolean;
  /** Rentang jam operasional default peminjaman ruangan. */
  defaultOperationalStart: string;
  defaultOperationalEnd: string;
  /** Batas ukuran unggahan dokumen (MB). */
  maxUploadSizeMb: number;
  /** Nama instansi pada kop dokumen/laporan. */
  institutionName: string;
  facultyName: string;
  /** Alamat tautan notifikasi email. */
  appUrl: string;
};

export const DEFAULT_SETTINGS: SystemSettings = {
  leadTimeTorDays: 5,
  leadTimeMeetingDays: 3,
  leadTimeDefaultDays: 3,
  enforceLeadTime: true,
  enforceRoomCapacity: true,
  requireActivityDocument: true,
  requireWeekendCommittee: true,
  requirePicForWeekdayActivity: true,
  allowedEmailDomains: ["unej.ac.id", "students.unej.ac.id", "mail.unej.ac.id"],
  allowSelfRegistration: true,
  requireEmailVerification: false,
  defaultOperationalStart: "07:00",
  defaultOperationalEnd: "21:00",
  maxUploadSizeMb: 10,
  institutionName: "Universitas Jember",
  facultyName: "Fakultas Ilmu Komputer",
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};

const SETTINGS_KEY = "core";

export async function getSettings(): Promise<SystemSettings> {
  try {
    const rows = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, SETTINGS_KEY))
      .limit(1);
    const stored = rows[0]?.value as Partial<SystemSettings> | null;
    return { ...DEFAULT_SETTINGS, appUrl: stored?.appUrl ?? DEFAULT_SETTINGS.appUrl, ...stored };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(
  patch: Partial<SystemSettings>,
  updatedById?: string,
): Promise<SystemSettings> {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await db
    .insert(systemSettings)
    .values({ key: SETTINGS_KEY, value: next, updatedById, description: "Konfigurasi inti sistem SIPAK" })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: next, updatedById, updatedAt: new Date() },
    });
  return next;
}
