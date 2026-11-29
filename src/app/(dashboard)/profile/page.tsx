"use client";

import { useEffect, useState } from "react";
import { KeyRound, LogOut, Save, ShieldCheck, User as UserIcon } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DetailGrid,
  Field,
  Input,
  KeyValue,
  PageHeader,
} from "@/components/ui/primitives";
import { extractApiError, useToast } from "@/components/ui/toast";
import { ROLES } from "@/lib/constants";
import { formatTanggalWaktu } from "@/lib/utils";

type Profile = {
  id: string;
  email: string;
  fullName: string;
  nipNim: string | null;
  phone: string | null;
  userType: string;
  status: string;
  departmentId: string | null;
  departmentName: string | null;
  emailVerifiedAt: string | null;
  roles: string[];
};

export default function ProfilePage() {
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ fullName: "", phone: "", nipNim: "", departmentId: "" });
  const [pwd, setPwd] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    (async () => {
      const [meRes, metaRes] = await Promise.all([
        fetch("/api/v1/users/me", { cache: "no-store" }),
        fetch("/api/v1/public/meta", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const json = (await meRes.json()) as { data: { user: Profile } };
        setProfile(json.data.user);
        setForm({
          fullName: json.data.user.fullName,
          phone: json.data.user.phone ?? "",
          nipNim: json.data.user.nipNim ?? "",
          departmentId: json.data.user.departmentId ?? "",
        });
      }
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as { data: { departments: { id: string; name: string }[] } };
        setDepartments(meta.data.departments ?? []);
      }
    })();
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, departmentId: form.departmentId || null }),
      });
      if (!res.ok) {
        toast.error("Gagal menyimpan profil", await extractApiError(res));
        return;
      }
      toast.success("Profil berhasil diperbarui");
      const json = (await res.json()) as { data: { user: { fullName: string } } };
      setProfile((p) => (p ? { ...p, fullName: json.data.user.fullName, phone: form.phone, nipNim: form.nipNim } : p));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwd.newPassword !== pwd.confirm) {
      toast.error("Konfirmasi kata sandi tidak sama");
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch("/api/v1/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: pwd.currentPassword, newPassword: pwd.newPassword }),
      });
      if (!res.ok) {
        toast.error("Gagal mengubah kata sandi", await extractApiError(res));
        return;
      }
      toast.success("Kata sandi berhasil diubah");
      setPwd({ currentPassword: "", newPassword: "", confirm: "" });
    } finally {
      setSavingPwd(false);
    }
  };

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  if (!profile) {
    return (
      <div className="space-y-5">
        <PageHeader title="Profil Saya" description="Memuat data profil…" />
        <Card>
          <CardBody className="text-sm text-slate-500">Memuat data profil…</CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profil Saya"
        description="Kelola data diri, peran sistem, dan keamanan akun Anda."
        breadcrumb={<span>Dashboard <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Profil</span></span>}
        actions={
          <Button variant="secondary" onClick={logout}>
            <LogOut className="size-4" />
            Keluar
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Data Diri" description="Data ini otomatis mengisi formulir pengajuan." icon={<UserIcon className="size-5" />} />
          <CardBody>
            <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama lengkap" required className="sm:col-span-2">
                <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} />
              </Field>
              <Field label="Email institusi" hint="Email tidak dapat diubah sendiri. Hubungi Super Admin bila salah.">
                <Input value={profile.email} disabled />
              </Field>
              <Field label="NIP / NIM">
                <Input value={form.nipNim} onChange={(e) => setForm({ ...form, nipNim: e.target.value })} />
              </Field>
              <Field label="Nomor telepon">
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="08xxxxxxxxxx" />
              </Field>
              <Field label="Program studi / unit">
                <select
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  <option value="">— Tidak ditentukan —</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Button type="submit" loading={savingProfile}>
                  {!savingProfile ? <Save className="size-4" /> : null}
                  Simpan perubahan
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Peran & Hak Akses" icon={<ShieldCheck className="size-5" />} />
            <CardBody className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {profile.roles.map((code) => (
                  <Badge key={code} tone="blue">
                    {ROLES.find((r) => r.code === code)?.name ?? code}
                  </Badge>
                ))}
                {profile.roles.length === 0 ? <Badge tone="amber">Menunggu penetapan role</Badge> : null}
              </div>
              <DetailGrid cols={1}>
                <KeyValue label="Jenis pengguna" value={profile.userType === "STUDENT" ? "Mahasiswa" : profile.userType === "LECTURER" ? "Dosen" : "Tenaga Kependidikan"} />
                <KeyValue label="Status akun" value={profile.status === "ACTIVE" ? "Aktif" : profile.status} />
                <KeyValue label="Email terverifikasi" value={profile.emailVerifiedAt ? formatTanggalWaktu(profile.emailVerifiedAt) : "Belum diverifikasi"} />
              </DetailGrid>
              <Alert tone="slate">
                Peran ditetapkan oleh Super Admin. Satu pengguna dapat memiliki lebih dari satu peran, dan setiap
                pemeriksaan hak akses dilakukan di sisi server.
              </Alert>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Keamanan Akun" icon={<KeyRound className="size-5" />} />
            <CardBody>
              <form onSubmit={savePassword} className="space-y-3">
                <Field label="Kata sandi lama" required>
                  <Input type="password" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} required />
                </Field>
                <Field label="Kata sandi baru" required hint="Minimal 8 karakter, mengandung huruf dan angka.">
                  <Input type="password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} required minLength={8} />
                </Field>
                <Field label="Konfirmasi kata sandi baru" required>
                  <Input type="password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} required minLength={8} />
                </Field>
                <Button type="submit" variant="secondary" loading={savingPwd} className="w-full">
                  Ubah kata sandi
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
