"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound } from "lucide-react";
import { Alert, Button, Card, Field, Input } from "@/components/ui/primitives";

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error ?? "Token tidak valid atau kedaluwarsa");
        return;
      }
      setSuccess(true);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="size-7" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-900">Kata sandi diperbarui</h1>
        <p className="mt-2 text-sm text-slate-600">Silakan masuk kembali dengan kata sandi baru Anda.</p>
        <Button className="mt-6 w-full" onClick={() => router.push("/login")}>
          Masuk Sekarang
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">Atur Ulang Kata Sandi</h1>
      <p className="mt-1 text-sm text-slate-600">
        Masukkan token yang dikirim ke email Anda beserta kata sandi baru.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {error ? <Alert tone="red">{error}</Alert> : null}
        <Field label="Token reset" required>
          <Input value={token} onChange={(e) => setToken(e.target.value)} required placeholder="Tempel token dari email" />
        </Field>
        <Field label="Kata sandi baru" required hint="Minimal 8 karakter, mengandung huruf dan angka.">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </Field>
        <Field label="Konfirmasi kata sandi baru" required>
          <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} />
        </Field>
        <Button type="submit" loading={loading} size="lg" className="w-full">
          {!loading ? <KeyRound className="size-4" /> : null}
          Simpan Kata Sandi Baru
        </Button>
        <p className="text-center text-sm text-slate-600">
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Kembali ke halaman masuk
          </Link>
        </p>
      </form>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Card className="p-8 text-sm text-slate-500">Memuat formulir…</Card>}>
      <ResetForm />
    </Suspense>
  );
}
