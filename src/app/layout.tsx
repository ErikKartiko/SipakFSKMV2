import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: {
    default: "SIPAK FASILKOM — Sistem Informasi Pengajuan Kegiatan & Peminjaman Sarana",
    template: "%s · SIPAK FASILKOM",
  },
  description:
    "Satu pintu pelayanan digital pengajuan kegiatan dan peminjaman sarana Fakultas Ilmu Komputer Universitas Jember.",
  keywords: [
    "SIPAK",
    "FASILKOM",
    "Universitas Jember",
    "Pengajuan Kegiatan",
    "Peminjaman Ruangan",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f2447",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-100 font-sans text-slate-800 antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
