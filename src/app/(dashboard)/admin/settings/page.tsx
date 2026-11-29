"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, Save, Settings2, ShieldCheck } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { extractApiError, useToast } from "@/components/ui/toast";
import { formatTanggalWaktu } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Settings = Record<string, any>;

export default function AdminSettingsPage() {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [domains, setDomains] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/settings", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { data: { settings: Settings; emailLogs: any[] } };
      setSettings(json.data.settings);
      setDomains((json.data.settings.allowedEmailDomains ?? []).join(", "));
      setEmailLogs(json.data.emailLogs ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const payload = {
        ...settings,
        allowedEmailDomains: domains
          .split(",")
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean),
      };
      const res = await fetch("/api/v1/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        toast.error("Gagal menyimpan konfigurasi", await extractApiError(res));
        return;
      }
      toast.success("Konfigurasi sistem berhasil disimpan");
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className="space-y-5">
        <PageHeader title="Pengaturan Sistem" description="Memuat konfigurasi…" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const set = (key: string, value: unknown) => setSettings((s) => ({ ...s, [key]: value }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengaturan Sistem"
        description="Konfigurasi aturan bisnis, pendaftaran akun, whitelist domain email, dan batas unggahan. Seluruh aturan dibaca dari sini — tidak di-hardcode pada frontend."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Pengaturan Sistem</span></span>}
        actions={
          <Button onClick={() => void save()} loading={saving}>
            {!saving ? <Save className="size-4" /> : null}
            Simpan konfigurasi
          </Button>
        }
      />

      <Alert tone="amber" title="Hanya Super Admin yang dapat mengubah konfigurasi">
        Perubahan konfigurasi dicatat pada audit trail beserta administrator dan waktu perubahan.
      </Alert>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Aturan Lead Time Pengajuan" description="Dihitung dalam hari kerja (tidak termasuk Sabtu, Minggu, dan hari libur terdaftar)" icon={<Settings2 className="size-5" />} />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Kegiatan dengan TOR (hari kerja)" required>
              <Input type="number" min={0} value={Number(settings.leadTimeTorDays ?? 0)} onChange={(e) => set("leadTimeTorDays", Number(e.target.value))} />
            </Field>
            <Field label="Rapat (hari kerja)" required>
              <Input type="number" min={0} value={Number(settings.leadTimeMeetingDays ?? 0)} onChange={(e) => set("leadTimeMeetingDays", Number(e.target.value))} />
            </Field>
            <Field label="Jenis kegiatan lain (hari kerja)">
              <Input type="number" min={0} value={Number(settings.leadTimeDefaultDays ?? 0)} onChange={(e) => set("leadTimeDefaultDays", Number(e.target.value))} />
            </Field>
            <Field label="Batas unggahan dokumen (MB)">
              <Input type="number" min={1} value={Number(settings.maxUploadSizeMb ?? 10)} onChange={(e) => set("maxUploadSizeMb", Number(e.target.value))} />
            </Field>
            <div className="space-y-2 sm:col-span-2">
              <ToggleField label="Terapkan pemeriksaan lead time saat pengiriman" checked={Boolean(settings.enforceLeadTime)} onChange={(v) => set("enforceLeadTime", v)} />
              <ToggleField label="Periksa kapasitas ruangan terhadap jumlah peserta" checked={Boolean(settings.enforceRoomCapacity)} onChange={(v) => set("enforceRoomCapacity", v)} />
              <ToggleField label="Wajib lampiran Proposal/TOR untuk pengajuan kegiatan" checked={Boolean(settings.requireActivityDocument)} onChange={(v) => set("requireActivityDocument", v)} />
              <ToggleField label="Wajib panitia untuk kegiatan akhir pekan" checked={Boolean(settings.requireWeekendCommittee)} onChange={(v) => set("requireWeekendCommittee", v)} />
              <ToggleField label="Wajib PIC pelaporan untuk kegiatan hari kerja tanpa panitia" checked={Boolean(settings.requirePicForWeekdayActivity)} onChange={(v) => set("requirePicForWeekdayActivity", v)} />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Akun & Pendaftaran" description="Whitelist domain email institusi dan kebijakan aktivasi akun" icon={<ShieldCheck className="size-5" />} />
          <CardBody className="space-y-4">
            <Field
              label="Domain email yang diizinkan"
              hint="Pisahkan dengan koma. Jangan mengasumsikan format email sebelum dikonfigurasi."
            >
              <Input value={domains} onChange={(e) => setDomains(e.target.value)} placeholder="unej.ac.id, students.unej.ac.id" />
            </Field>
            <div className="space-y-2">
              <ToggleField label="Izinkan pendaftaran mandiri" checked={Boolean(settings.allowSelfRegistration)} onChange={(v) => set("allowSelfRegistration", v)} />
              <ToggleField label="Wajib verifikasi email sebelum mengajukan" checked={Boolean(settings.requireEmailVerification)} onChange={(v) => set("requireEmailVerification", v)} />
            </div>
            <Field label="Jam operasional default — mulai">
              <Input value={String(settings.defaultOperationalStart ?? "07:00")} onChange={(e) => set("defaultOperationalStart", e.target.value)} placeholder="07:00" />
            </Field>
            <Field label="Jam operasional default — selesai">
              <Input value={String(settings.defaultOperationalEnd ?? "21:00")} onChange={(e) => set("defaultOperationalEnd", e.target.value)} placeholder="21:00" />
            </Field>
            <Field label="Nama fakultas">
              <Input value={String(settings.facultyName ?? "")} onChange={(e) => set("facultyName", e.target.value)} />
            </Field>
            <Field label="Nama institusi">
              <Input value={String(settings.institutionName ?? "")} onChange={(e) => set("institutionName", e.target.value)} />
            </Field>
            <Field label="URL aplikasi (untuk tautan notifikasi email)">
              <Input value={String(settings.appUrl ?? "")} onChange={(e) => set("appUrl", e.target.value)} placeholder="https://sipak.fasilkom.unej.ac.id" />
            </Field>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Log pengiriman email"
          description="Sistem tidak pernah mengklaim email terkirim bila pengiriman gagal atau SMTP belum dikonfigurasi."
          icon={<Mail className="size-5" />}
        />
        <CardBody className="p-0">
          {emailLogs.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Belum ada pengiriman email tercatat. Konfigurasikan SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, dan
              EMAIL_FROM pada environment untuk mengaktifkan notifikasi email.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                    <th className="px-4 py-2.5">Waktu</th>
                    <th className="px-4 py-2.5">Penerima</th>
                    <th className="px-4 py-2.5">Subjek</th>
                    <th className="px-4 py-2.5">Template</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {emailLogs.map((log) => (
                    <tr key={log.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5 text-xs">{formatTanggalWaktu(log.createdAt)}</td>
                      <td className="px-4 py-2.5 text-xs">{log.toEmail}</td>
                      <td className="px-4 py-2.5 text-xs">{log.subject}</td>
                      <td className="px-4 py-2.5 text-xs">{log.template ?? "-"}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={log.status === "SENT" ? "green" : log.status === "FAILED" ? "red" : log.status === "SKIPPED" ? "amber" : "slate"}>
                          {log.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-500">{log.error ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function ToggleField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 transition hover:border-brand-300">
      <input type="checkbox" className="mt-0.5 size-4 rounded border-slate-300 text-brand-700" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
