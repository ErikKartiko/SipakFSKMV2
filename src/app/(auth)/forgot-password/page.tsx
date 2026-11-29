"use client";

import { useState } from "react";
import Link from "next/link";
import { Info, KeyRound, Mail } from "lucide-react";
import { Alert, Button, Card, Field, Input } from "@/components/ui/primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error ?? "Permintaan gagal diproses");
        return;
      }
      setSent(true);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">Lupa Kata Sandi</h1>
      <p className="mt-1 text-sm text-slate-600">
        Masukkan email institusi yang terdaftar. Tautan pengaturan ulang kata sandi akan dikirim bila SMTP sistem telah
        dikonfigurasi.
      </p>

      {sent ? (
        <div className="mt-6 space-y-3">
          <Alert tone="green" title="Permintaan diterima" icon={<Info className="size-4" />}>
            Bila email <strong>{email}</strong> terdaftar, tautan reset telah diproses. Periksa kotak masuk dan folder
            spam Anda.
          </Alert>
          <Alert tone="amber" title="Status pengiriman email dicatat sistem">
            Sistem tidak pernah menampilkan keberhasilan palsu. Status pengiriman (SENT / FAILED / SKIPPED) tercatat pada
            tabel email log. Bila SMTP belum dikonfigurasi, Super Admin dapat mengatur ulang kata sandi Anda melalui menu
            <strong> Manajemen Pengguna</strong>.
          </Alert>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setSent(false)}>
              Kirim Ulang
            </Button>
            <Link href="/login">
              <Button>Kembali ke Halaman Masuk</Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          {error ? <Alert tone="red">{error}</Alert> : null}
          <Field label="Email institusi" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="nama@unej.ac.id"
                className="pl-9"
              />
            </div>
          </Field>
          <Button type="submit" loading={loading} size="lg" className="w-full">
            {!loading ? <KeyRound className="size-4" /> : null}
            Kirim Tautan Reset
          </Button>
          <p className="text-center text-sm text-slate-600">
            Ingat kata sandi Anda?{" "}
            <Link href="/login" className="font-semibold text-brand-700 hover:underline">
              Masuk
            </Link>
          </p>
        </form>
      )}
    </Card>
  );
}
