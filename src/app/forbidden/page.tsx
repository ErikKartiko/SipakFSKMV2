import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export const metadata = { title: "Akses Ditolak" };

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center card-shadow">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldAlert className="size-7" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-900">Akses Ditolak (403)</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Akun Anda tidak memiliki peran yang diperlukan untuk membuka halaman ini. Seluruh pemeriksaan hak akses
          dilakukan di sisi server. Hubungi Administrator atau Super Admin bila Anda merasa seharusnya memiliki akses.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/dashboard">
            <Button className="w-full sm:w-auto">Kembali ke Dashboard</Button>
          </Link>
          <Link href="/profile">
            <Button variant="secondary" className="w-full sm:w-auto">
              Lihat Peran Saya
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
