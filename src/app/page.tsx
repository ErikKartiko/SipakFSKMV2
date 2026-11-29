import Link from "next/link";
import { sql } from "drizzle-orm";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Coins,
  DoorOpen,
  FileText,
  LayoutDashboard,
  LogIn,
  ShieldCheck,
  Users,
} from "lucide-react";
import { db } from "@/db";
import { buildings, rooms } from "@/db/schema";
import { APP_NAME, APP_NAME_LONG, FACULTY, UNIVERSITY } from "@/lib/constants";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatAngka } from "@/lib/utils";

const MODULES = [
  {
    icon: FileText,
    title: "Pengajuan Kegiatan Terpusat",
    description:
      "Formulir bertahap 9 langkah untuk pengajuan kegiatan, peminjaman ruangan, atau keduanya dalam satu nomor registrasi otomatis.",
  },
  {
    icon: DoorOpen,
    title: "Peminjaman Sarana & Ruangan",
    description:
      "Seluruh ruangan fakultas: ruang kelas, laboratorium, auditorium, ruang rapat, dan fasilitas khusus lengkap dengan kapasitas serta fasilitasnya.",
  },
  {
    icon: CalendarDays,
    title: "Kalender Ketersediaan Real-time",
    description:
      "Tampilan bulanan, mingguan, dan daftar peminjaman. Bentrok jadwal dicegah otomatis di level basis data (exclusion constraint).",
  },
  {
    icon: ShieldCheck,
    title: "Workflow Verifikasi Bertahap",
    description:
      "Verifikasi, permintaan revisi, persetujuan, hingga penutupan kegiatan dengan timeline proses dan catatan admin yang terekam.",
  },
  {
    icon: Coins,
    title: "Integrasi Anggaran & Kebutuhan",
    description:
      "Sumber pendanaan, estimasi, pengajuan, persetujuan anggaran, serta kebutuhan konsumsi, transportasi, narasumber, dan laboratorium.",
  },
  {
    icon: LayoutDashboard,
    title: "Dashboard & Laporan Pimpinan",
    description:
      "Statistik kegiatan, penggunaan ruangan, rekap anggaran, ekspor Excel dan PDF untuk monitoring pimpinan fakultas.",
  },
];

const FEATURES = [
  "Nomor registrasi otomatis SIPAK/TAHUN/NOMOR URUT",
  "Aturan minimal hari kerja dapat dikonfigurasi",
  "Versioning dokumen — berkas lama tidak hilang",
  "Notifikasi dalam aplikasi dan email",
  "Penugasan internal dan manajemen panitia",
  "Audit trail seluruh tindakan admin",
];

export default async function LandingPage() {
  let buildingCount = 0;
  let roomCount = 0;
  let totalCapacity = 0;
  try {
    const [b] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(buildings);
    const [r] = await db
      .select({ total: sql<number>`COUNT(*)::int`, capacity: sql<number>`COALESCE(SUM(${rooms.capacity}),0)::int` })
      .from(rooms);
    buildingCount = Number(b?.total ?? 0);
    roomCount = Number(r?.total ?? 0);
    totalCapacity = Number(r?.capacity ?? 0);
  } catch {
    buildingCount = 0;
    roomCount = 0;
    totalCapacity = 0;
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-900 text-sm font-black text-white">
              SK
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold text-slate-900">{APP_NAME}</p>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                {FACULTY} — {UNIVERSITY}
              </p>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <Link href="/login" className="hidden text-sm font-semibold text-slate-600 transition hover:text-brand-700 sm:block">
              Masuk
            </Link>
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-bold text-white transition hover:bg-brand-800"
            >
              <LogIn className="size-4" />
              Masuk Sistem
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 20%, #7ba7f0 0, transparent 45%), radial-gradient(circle at 85% 10%, #4d7fd6 0, transparent 40%), linear-gradient(120deg, transparent 0, rgba(255,255,255,.08) 50%, transparent 100%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <Badge tone="blue" className="bg-white/10 text-white ring-white/20">
            Satu pintu pelayanan digital fakultas
          </Badge>
          <h1 className="mt-5 max-w-4xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">
            {APP_NAME}
          </h1>
          <p className="mt-3 max-w-3xl text-base font-medium text-white/80 sm:text-lg">{APP_NAME_LONG}</p>
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-white/70 sm:text-base">
            Menggantikan Google Forms, Google Sheets, dan dokumen terpisah menjadi satu sistem terintegrasi untuk
            pengajuan kegiatan, peminjaman ruangan, pengelolaan anggaran, administrasi kegiatan, serta monitoring
            pimpinan di lingkungan {FACULTY} {UNIVERSITY}.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-bold text-brand-900 shadow-lg transition hover:bg-brand-50"
            >
              Masuk ke Aplikasi
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/requests/new"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/30 px-5 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Buat Pengajuan Baru
            </Link>
          </div>

          <dl className="mt-12 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Gedung", value: formatAngka(buildingCount), icon: LayoutDashboard },
              { label: "Ruangan Terdata", value: formatAngka(roomCount), icon: DoorOpen },
              { label: "Total Kapasitas", value: `${formatAngka(totalCapacity)} orang`, icon: Users },
              { label: "Peran Pengguna", value: "7 role", icon: ShieldCheck },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/15 bg-white/5 p-4 backdrop-blur">
                <item.icon className="size-5 text-white/70" />
                <dt className="mt-2 text-xs uppercase tracking-wide text-white/60">{item.label}</dt>
                <dd className="mt-0.5 text-lg font-bold">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Modul utama sistem
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Seluruh modul terhubung pada satu basis data dengan hak akses berbasis peran yang diperiksa di sisi server.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((module) => (
            <Card key={module.title} className="p-5 transition hover:border-brand-300 hover:shadow-md">
              <div className="flex size-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <module.icon className="size-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{module.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{module.description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Tiga jenis pengajuan dalam satu sistem
            </h2>
            <div className="mt-6 space-y-3">
              {[
                { code: "A", title: "Pengajuan Kegiatan Saja", desc: "Kegiatan yang tidak membutuhkan peminjaman ruangan fakultas." },
                { code: "B", title: "Peminjaman Ruangan Saja", desc: "Peminjaman ruangan tanpa membuat pengajuan kegiatan terpisah." },
                { code: "C", title: "Kegiatan + Peminjaman Ruangan", desc: "Pengajuan kegiatan yang sekaligus membutuhkan fasilitas ruangan." },
              ].map((item) => (
                <div key={item.code} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-sm font-bold text-white">
                    {item.code}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="mt-0.5 text-sm text-slate-600">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Keunggulan sistem</h2>
            <ul className="mt-6 space-y-3">
              {FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 rounded-xl border border-brand-200 bg-brand-50 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
                <CalendarCheck2 className="size-4" />
                Pencegahan bentrok jadwal di level basis data
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-brand-900/80">
                Pemesanan yang menunggu verifikasi menahan slot sementara. Dua transaksi simultan pada ruangan dan
                rentang waktu yang sama akan ditolak oleh PostgreSQL exclusion constraint, bukan hanya oleh pemeriksaan
                di browser.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-brand-950 py-10 text-white/70">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="text-sm font-bold text-white">
              {APP_NAME} — {FACULTY} {UNIVERSITY}
            </p>
            <p className="mt-1 text-xs">
              Jl. Kalimantan No. 37, Kampus Tegalboto, Jember · Zona waktu Asia/Jakarta (WIB)
            </p>
          </div>
          <Button variant="secondary" size="sm" className="border-white/20 bg-white/10 text-white hover:bg-white/20">
            <Link href="/login" className="flex items-center gap-2">
              Masuk sebagai pengguna <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </footer>
    </div>
  );
}
