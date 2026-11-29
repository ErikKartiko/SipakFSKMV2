import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarCheck2, DoorOpen, FileCheck2, ShieldCheck } from "lucide-react";
import { APP_NAME, FACULTY, UNIVERSITY } from "@/lib/constants";

const HIGHLIGHTS = [
  { icon: FileCheck2, text: "Pengajuan kegiatan dengan nomor registrasi otomatis" },
  { icon: DoorOpen, text: "Peminjaman seluruh ruangan fakultas tanpa bentrok jadwal" },
  { icon: CalendarCheck2, text: "Kalender ketersediaan ruangan secara real-time" },
  { icon: ShieldCheck, text: "Workflow verifikasi, revisi, dan persetujuan yang terekam" },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-slate-100 lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 15%, #7ba7f0 0, transparent 45%), radial-gradient(circle at 80% 80%, #3f6fc4 0, transparent 45%)",
          }}
        />
        <div className="relative">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-xl bg-white/10 text-base font-black ring-1 ring-white/20">
              SK
            </span>
            <span className="leading-tight">
              <span className="block text-base font-bold">{APP_NAME}</span>
              <span className="block text-xs text-white/60">
                {FACULTY} — {UNIVERSITY}
              </span>
            </span>
          </Link>
        </div>

        <div className="relative max-w-lg">
          <h2 className="text-3xl font-bold leading-tight">
            Satu pintu pelayanan digital pengajuan kegiatan dan peminjaman sarana.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Menggantikan Google Forms, Google Sheets, dan dokumen terpisah. Seluruh pengajuan, jadwal ruangan,
            anggaran, dokumen, dan pelaporan terkelola dalam satu basis data.
          </p>
          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map((item) => (
              <li key={item.text} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <item.icon className="size-4.5 text-white/90" />
                </span>
                <span className="pt-1.5 text-sm text-white/85">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/40">
          © {new Date().getFullYear()} {FACULTY} {UNIVERSITY}. Seluruh aktivitas tercatat dalam audit trail sistem.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
