"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, Eye, EyeOff, Lock, LogIn, Mail } from "lucide-react";
import { Button, Card, Field, Input } from "@/components/ui/primitives";
import { Alert } from "@/components/ui/primitives";
import { extractApiError } from "@/components/ui/toast";

const DEMO_ACCOUNTS = [
  { label: "Super Admin", email: "superadmin@fasilkom.unej.ac.id", desc: "Akses penuh sistem" },
  { label: "Admin Fakultas", email: "admin@fasilkom.unej.ac.id", desc: "Verifikasi & persetujuan" },
  { label: "Admin Sarana", email: "sarana@fasilkom.unej.ac.id", desc: "Gedung, ruangan, jadwal" },
  { label: "Admin Kegiatan", email: "kegiatan@fasilkom.unej.ac.id", desc: "Kelengkapan & dokumen" },
  { label: "Pimpinan", email: "pimpinan@fasilkom.unej.ac.id", desc: "Monitoring & laporan" },
  { label: "Dosen", email: "budi.santoso@unej.ac.id", desc: "Pengajuan kegiatan dosen" },
  { label: "Mahasiswa", email: "e31211234@students.unej.ac.id", desc: "Pengajuan kegiatan mahasiswa" },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError(await extractApiError(res));
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi jaringan Anda.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 lg:hidden">
        <p className="text-lg font-black text-brand-900">SIPAK FASILKOM</p>
        <p className="text-xs text-slate-500">Fakultas Ilmu Komputer — Universitas Jember</p>
      </div>

      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Masuk ke SIPAK</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gunakan email institusi dan kata sandi Anda untuk melanjutkan.
        </p>

        {error ? (
          <div className="mt-5">
            <Alert tone="red" title="Gagal masuk" icon={<AlertTriangle className="size-4" />}>
              {error}
            </Alert>
          </div>
        ) : null}

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Email institusi" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@unej.ac.id"
                className="pl-9"
              />
            </div>
          </Field>

          <Field label="Kata sandi" required>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="pl-9 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-between text-sm">
            <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
              Lupa kata sandi?
            </Link>
            <Link href="/register" className="font-semibold text-slate-600 hover:underline">
              Daftar akun baru
            </Link>
          </div>

          <Button type="submit" loading={loading} size="lg" className="w-full">
            {!loading ? <LogIn className="size-4" /> : null}
            Masuk
          </Button>
        </form>
      </Card>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowDemo((v) => !v)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white/60 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
        >
          Akun demo lingkungan pengembangan
          <ArrowRight className={`size-3.5 transition ${showDemo ? "rotate-90" : ""}`} />
        </button>

        {showDemo ? (
          <Card className="mt-3 divide-y divide-slate-100 p-0">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => {
                  setEmail(account.email);
                  setPassword("Sipak@2026");
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-brand-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-slate-800">{account.label}</span>
                  <span className="block truncate text-[11px] text-slate-500">{account.email}</span>
                </span>
                <span className="shrink-0 text-[10px] font-semibold text-slate-400">{account.desc}</span>
              </button>
            ))}
            <p className="px-4 py-2.5 text-[11px] text-slate-500">
              Kata sandi seluruh akun demo: <strong className="text-slate-700">Sipak@2026</strong>. Data ini dimuat ke
              basis data melalui seed dan dapat diubah Super Admin pada menu Manajemen Pengguna.
            </p>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Card className="p-8 text-sm text-slate-500">Memuat formulir…</Card>}>
      <LoginForm />
    </Suspense>
  );
}
