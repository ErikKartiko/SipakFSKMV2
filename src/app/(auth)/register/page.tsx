"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, UserPlus } from "lucide-react";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui/primitives";
import { extractApiError } from "@/components/ui/toast";

type DepartmentOption = { id: string; code: string; name: string };

export default function RegisterPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    nipNim: "",
    phone: "",
    userType: "STUDENT",
    departmentCode: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/v1/public/meta")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.data?.departments) setDepartments(json.data.departments as DepartmentOption[]);
      })
      .catch(() => undefined);
  }, []);

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setDetails([]);
    if (form.password !== form.confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          nipNim: form.nipNim,
          phone: form.phone,
          userType: form.userType,
          departmentCode: form.departmentCode,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string; details?: { message: string }[] };
      if (!res.ok || !json.success) {
        setError(json.error ?? (await extractApiError(res)));
        setDetails((json.details ?? []).map((d) => d.message).filter(Boolean));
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
        <h1 className="mt-5 text-xl font-bold text-slate-900">Akun berhasil dibuat</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Akun Anda telah terdaftar di SIPAK FASILKOM. Silakan masuk menggunakan email dan kata sandi yang baru saja
          Anda daftarkan.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={() => router.push("/login")}>Masuk Sekarang</Button>
          <Button variant="secondary" onClick={() => setSuccess(false)}>
            Daftarkan Akun Lain
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">Pendaftaran Akun</h1>
      <p className="mt-1 text-sm text-slate-600">
        Pendaftaran menggunakan email institusi Universitas Jember. Role awal diberikan otomatis sesuai jenis pengguna
        dan dapat disesuaikan oleh Super Admin.
      </p>

      {error ? (
        <div className="mt-5">
          <Alert tone="red" title="Pendaftaran gagal" icon={<AlertTriangle className="size-4" />}>
            {error}
            {details.length > 0 ? (
              <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs">
                {details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field label="Nama lengkap" required>
          <Input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} required minLength={3} placeholder="Nama sesuai identitas" />
        </Field>

        <Field label="Email institusi" required hint="Hanya domain yang diizinkan Super Admin yang dapat mendaftar.">
          <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required placeholder="nama@students.unej.ac.id" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="NIP / NIM">
            <Input value={form.nipNim} onChange={(e) => update("nipNim", e.target.value)} placeholder="E31211234" />
          </Field>
          <Field label="Nomor telepon">
            <Input value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="08xxxxxxxxxx" />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jenis pengguna" required>
            <Select value={form.userType} onChange={(e) => update("userType", e.target.value)}>
              <option value="STUDENT">Mahasiswa</option>
              <option value="LECTURER">Dosen</option>
              <option value="STAFF">Tenaga Kependidikan</option>
            </Select>
          </Field>
          <Field label="Program studi / unit">
            <Select value={form.departmentCode} onChange={(e) => update("departmentCode", e.target.value)}>
              <option value="">— Pilih program studi / unit —</option>
              {departments.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kata sandi" required hint="Minimal 8 karakter, mengandung huruf dan angka.">
            <Input type="password" value={form.password} onChange={(e) => update("password", e.target.value)} required minLength={8} />
          </Field>
          <Field label="Konfirmasi kata sandi" required>
            <Input type="password" value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} required minLength={8} />
          </Field>
        </div>

        <Button type="submit" loading={loading} size="lg" className="w-full">
          {!loading ? <UserPlus className="size-4" /> : null}
          Daftar Akun
        </Button>

        <p className="text-center text-sm text-slate-600">
          Sudah memiliki akun?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Masuk di sini
          </Link>
        </p>
      </form>
    </Card>
  );
}
