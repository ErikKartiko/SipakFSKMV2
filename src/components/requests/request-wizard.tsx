"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Coins,
  FileText,
  Info,
  ListChecks,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/dialog";
import { extractApiError, useToast } from "@/components/ui/toast";
import { cn, formatRupiah, formatTanggal, todayInJakarta } from "@/lib/utils";
import {
  ACTIVITY_TYPE_LABELS,
  DOCUMENT_TYPES,
  FUND_STATUSES,
  FUNDING_SOURCES,
  REQUIREMENT_TYPES,
  REQUEST_TYPES,
  ROOM_TYPES,
  SPEAKER_STATUSES,
  type RequestTypeCode,
} from "@/lib/constants";

export type MetaBuilding = { id: string; code: string; name: string };
export type MetaRoom = {
  id: string;
  code: string;
  name: string;
  capacity: number;
  floor: number;
  roomType: string;
  buildingId: string;
};
export type AvailabilityRoom = MetaRoom & {
  buildingName: string;
  operationalStart: string;
  operationalEnd: string;
  facilities: string[];
  slots: { start: string; end: string; label: string; status: string }[];
  freeRanges: { start: string; end: string }[];
  utilization: number;
};

type BookingDraft = {
  key: string;
  roomId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  participantCount: number;
  purpose: string;
  facilitiesNeeded: string[];
  notes: string;
};

type RequirementDraft = {
  key: string;
  requirementType: string;
  quantity: number;
  unit: string;
  details: Record<string, string>;
  notes: string;
};

type UploadedDoc = {
  id: string;
  title: string;
  documentType: string;
  fileName: string;
  sizeBytes: number;
  version: number;
};

export type WizardProfile = {
  fullName: string;
  email: string;
  nipNim: string | null;
  phone: string | null;
  departmentName: string | null;
  userType: string;
};

const DETAIL_FIELDS: Record<string, { key: string; label: string; placeholder?: string }[]> = {
  KONSUMSI: [
    { key: "jumlahPeserta", label: "Jumlah peserta" },
    { key: "jenisKonsumsi", label: "Jenis konsumsi", placeholder: "Snack / makan siang" },
    { key: "waktuKonsumsi", label: "Waktu konsumsi", placeholder: "09:30" },
  ],
  TRANSPORTASI: [
    { key: "jumlahOrang", label: "Jumlah orang" },
    { key: "tujuan", label: "Tujuan", placeholder: "Jember – Surabaya" },
    { key: "jenisTransportasi", label: "Jenis kebutuhan transportasi", placeholder: "Mobil dinas / bus" },
  ],
  NARASUMBER: [
    { key: "nama", label: "Nama narasumber" },
    { key: "instansi", label: "Instansi" },
    { key: "statusKonfirmasi", label: "Status konfirmasi", placeholder: "Sudah / belum" },
    { key: "perluSuratTugas", label: "Kebutuhan surat tugas", placeholder: "Ya / Tidak" },
  ],
  LABORATORIUM: [
    { key: "namaLab", label: "Nama laboratorium" },
    { key: "peralatan", label: "Peralatan" },
    { key: "alatBahan", label: "Alat dan bahan" },
    { key: "keteranganIzin", label: "Keterangan izin kepala laboratorium" },
  ],
  MODERATOR: [{ key: "nama", label: "Nama moderator" }],
  FASILITATOR: [{ key: "nama", label: "Nama fasilitator" }],
  PERALATAN: [{ key: "jenis", label: "Jenis peralatan" }],
  ALAT_BAHAN: [{ key: "rincian", label: "Rincian alat dan bahan" }],
  DOKUMENTASI: [{ key: "jenis", label: "Jenis dokumentasi", placeholder: "Foto / video" }],
  PUBLIKASI: [{ key: "kanal", label: "Kanal publikasi" }],
  LAINNYA: [{ key: "rincian", label: "Rincian kebutuhan" }],
};

const STEPS = [
  { key: "type", label: "Jenis Pengajuan", icon: ClipboardList },
  { key: "proposer", label: "Identitas Pengusul", icon: User },
  { key: "activity", label: "Informasi Kegiatan", icon: Info },
  { key: "schedule", label: "Jadwal", icon: CalendarDays },
  { key: "room", label: "Peminjaman Ruangan", icon: Building2 },
  { key: "budget", label: "Anggaran", icon: Coins },
  { key: "requirements", label: "Kebutuhan Kegiatan", icon: ListChecks },
  { key: "documents", label: "Unggah Dokumen", icon: FileText },
  { key: "confirm", label: "Konfirmasi", icon: CheckCircle2 },
];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function RequestWizard({
  profile,
  buildings,
  rooms,
  policies,
  departments,
  editRequestId = null,
  initialForm = null,
  initialDocs = null,
}: {
  profile: WizardProfile;
  buildings: MetaBuilding[];
  rooms: MetaRoom[];
  policies: {
    leadTimeTorDays: number;
    leadTimeMeetingDays: number;
    leadTimeDefaultDays: number;
    maxUploadSizeMb: number;
  };
  departments: { code: string; name: string }[];
  editRequestId?: string | null;
  initialForm?: Record<string, any> | null;
  initialDocs?: UploadedDoc[] | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const today = todayInJakarta();

  const [step, setStep] = useState(0);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [registrationNumber, setRegistrationNumber] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [issues, setIssues] = useState<{ code: string; severity: string; message: string }[]>([]);
  const [showIssues, setShowIssues] = useState(false);
  const [docs, setDocs] = useState<UploadedDoc[]>([]);

  // Mode perbaikan/pengeditan draft: isi ulang formulir dari data tersimpan.
  useEffect(() => {
    if (!editRequestId) return;
    setRequestId(editRequestId);
    if (initialDocs) setDocs(initialDocs);
    if (!initialForm) return;
    setForm((prev) => ({
      ...prev,
      requestType: (initialForm.requestType as any) ?? prev.requestType,
      proposer: { ...prev.proposer, ...(initialForm.proposer ?? {}) },
      activity: { ...prev.activity, ...(initialForm.activity ?? {}) },
      schedule: { ...prev.schedule, ...(initialForm.schedule ?? {}) },
      budget: { ...prev.budget, ...(initialForm.budget ?? {}) },
      bookings: (initialForm.bookings as BookingDraft[]) ?? prev.bookings,
      requirements: (initialForm.requirements as RequirementDraft[]) ?? prev.requirements,
      exceptionReason: (initialForm.exceptionReason as string) ?? prev.exceptionReason,
    }));
    setStep(1);
  }, [editRequestId, initialForm, initialDocs]);

  const [form, setForm] = useState({
    requestType: "EVENT_AND_ROOM" as RequestTypeCode,
    proposer: {
      proposerName: profile.fullName,
      proposerNipNim: profile.nipNim ?? "",
      proposerEmail: profile.email,
      proposerPhone: profile.phone ?? "",
      programStudi: profile.departmentName ?? "",
      unitOrganization: "",
      responsibleName: profile.fullName,
      responsibleContact: profile.phone ?? "",
    },
    activity: {
      name: "",
      activityType: "SEMINAR",
      organizer: "",
      description: "",
      objectives: "",
      targetParticipants: "",
      participantCount: 0,
      speakerName: "",
      speakerInstitution: "",
      speakerStatus: "NOT_REQUIRED",
      speakerHonorarium: 0,
      notes: "",
      picName: profile.fullName,
      picPhone: profile.phone ?? "",
    },
    schedule: {
      startDate: "",
      endDate: "",
      startTime: "08:00",
      endTime: "10:00",
      prepDate: "",
      facilityDate: "",
      facilityStart: "",
      facilityEnd: "",
      scheduleNotes: "",
    },
    bookings: [] as BookingDraft[],
    budget: {
      fundingSource: "DIPA FAKULTAS",
      fundStatus: "UNKNOWN",
      estimatedAmount: 0,
      requestedAmount: 0,
      notes: "",
    },
    requirements: [] as RequirementDraft[],
    exceptionReason: "",
  });

  const needsRoom = form.requestType !== "EVENT_ONLY";
  const needsActivity = form.requestType !== "ROOM_ONLY";

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const patchProposer = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, proposer: { ...prev.proposer, [key]: value } }));
  const patchActivity = (key: string, value: string | number) =>
    setForm((prev) => ({ ...prev, activity: { ...prev.activity, [key]: value } }));
  const patchSchedule = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, schedule: { ...prev.schedule, [key]: value } }));
  const patchBudget = (key: string, value: string | number) =>
    setForm((prev) => ({ ...prev, budget: { ...prev.budget, [key]: value } }));

  const validateStep = useCallback((): Record<string, string> => {
    const e: Record<string, string> = {};
    if (step === 1) {
      if (form.proposer.proposerName.trim().length < 3) e.proposerName = "Nama pengusul wajib diisi";
      if (!/^\S+@\S+\.\S+$/.test(form.proposer.proposerEmail)) e.proposerEmail = "Email pengusul tidak valid";
    }
    if (step === 2 && needsActivity) {
      if (form.activity.name.trim().length < 4) e.name = "Nama kegiatan minimal 4 karakter";
      if (!form.activity.organizer.trim()) e.organizer = "Penyelenggara wajib diisi";
      if (form.activity.participantCount <= 0) e.participantCount = "Jumlah peserta harus lebih dari 0";
      if (form.activity.speakerStatus !== "NOT_REQUIRED" && !form.activity.speakerName.trim()) {
        e.speakerName = "Nama narasumber wajib diisi bila memerlukan narasumber";
      }
    }
    if (step === 3 && needsActivity) {
      if (!form.schedule.startDate) e.startDate = "Tanggal kegiatan wajib diisi";
      if (!form.schedule.startTime) e.startTime = "Jam mulai wajib diisi";
      if (!form.schedule.endTime) e.endTime = "Jam selesai wajib diisi";
      if (form.schedule.startDate && form.schedule.endDate && form.schedule.endDate < form.schedule.startDate) {
        e.endDate = "Tanggal selesai tidak boleh sebelum tanggal mulai";
      }
      if (form.schedule.startTime && form.schedule.endTime && form.schedule.endTime <= form.schedule.startTime) {
        e.endTime = "Jam selesai harus setelah jam mulai";
      }
    }
    if (step === 4 && needsRoom) {
      if (form.bookings.length === 0) e.bookings = "Pilih minimal satu ruangan beserta jadwalnya";
      form.bookings.forEach((b, i) => {
        if (!b.roomId) e[`booking-${i}-room`] = "Ruangan wajib dipilih";
        if (!b.bookingDate) e[`booking-${i}-date`] = "Tanggal wajib diisi";
        if (b.endTime <= b.startTime) e[`booking-${i}-time`] = "Jam selesai harus setelah jam mulai";
      });
      const keys = new Set(form.bookings.map((b) => `${b.roomId}|${b.bookingDate}|${b.startTime}|${b.endTime}`));
      if (keys.size !== form.bookings.length) e.bookings = "Terdapat baris peminjaman yang duplikat";
    }
    if (step === 5 && needsActivity) {
      if (form.budget.estimatedAmount < 0 || form.budget.requestedAmount < 0) {
        e.amount = "Nominal anggaran tidak boleh negatif";
      }
    }
    return e;
  }, [step, form, needsRoom, needsActivity]);

  const buildPayload = () => ({
    requestType: form.requestType,
    proposer: form.proposer,
    activity: needsActivity ? form.activity : null,
    schedule: needsActivity ? form.schedule : form.bookings.length
      ? {
          startDate: form.bookings[0].bookingDate,
          endDate: form.bookings[form.bookings.length - 1].bookingDate,
          startTime: form.bookings[0].startTime,
          endTime: form.bookings[0].endTime,
          prepDate: "",
          facilityDate: "",
          facilityStart: "",
          facilityEnd: "",
          scheduleNotes: "",
        }
      : null,
    bookings: needsRoom
      ? form.bookings.map((b) => ({
          roomId: b.roomId,
          bookingDate: b.bookingDate,
          startTime: b.startTime,
          endTime: b.endTime,
          participantCount: b.participantCount || form.activity.participantCount,
          purpose: b.purpose || form.activity.name,
          facilitiesNeeded: b.facilitiesNeeded,
          notes: b.notes,
        }))
      : [],
    budget: needsActivity ? form.budget : null,
    requirements: form.requirements.map((r) => ({
      requirementType: r.requirementType,
      quantity: r.quantity,
      unit: r.unit,
      details: r.details,
      notes: r.notes,
    })),
    exceptionReason: form.exceptionReason,
  });

  const saveDraft = async (silent = false): Promise<string | null> => {
    setSaving(true);
    try {
      const payload = buildPayload();
      const res = await fetch(requestId ? `/api/v1/requests/${requestId}` : "/api/v1/requests", {
        method: requestId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { success: boolean; data?: { id: string }; error?: string };
      if (!res.ok || !json.success) {
        if (!silent) toast.error("Gagal menyimpan draft", json.error ?? "Periksa kembali isian formulir");
        return null;
      }
      const id = json.data?.id ?? requestId;
      if (id && !requestId) setRequestId(id);
      if (!silent) toast.success("Draft tersimpan", "Anda dapat melanjutkan pengisian atau mengirim pengajuan nanti.");
      return id ?? null;
    } catch {
      if (!silent) toast.error("Gagal terhubung ke server");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    const e = validateStep();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      toast.error("Lengkapi data yang wajib diisi", Object.values(e)[0]);
      return;
    }
    if (step === STEPS.length - 2) {
      const id = await saveDraft(true);
      if (!id) return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const prev = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    setSubmitting(true);
    setIssues([]);
    try {
      const id = requestId ?? (await saveDraft(true));
      if (!id) {
        setSubmitting(false);
        return;
      }
      const res = await fetch(`/api/v1/requests/${id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exceptionReason: form.exceptionReason }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { registrationNumber: string; issues: { code: string; severity: string; message: string }[] };
        error?: string;
        details?: { issues?: { code: string; severity: string; message: string }[] };
      };
      if (res.status === 422) {
        const list = json.details?.issues ?? [];
        setIssues(list);
        setShowIssues(true);
        toast.error("Pengajuan belum memenuhi ketentuan", `${list.length} temuan perlu ditindaklanjuti`);
        setSubmitting(false);
        return;
      }
      if (!res.ok || !json.success) {
        toast.error("Gagal mengirim pengajuan", json.error);
        setSubmitting(false);
        return;
      }
      setRegistrationNumber(json.data?.registrationNumber ?? null);
      toast.success("Pengajuan berhasil dikirim", `Nomor registrasi: ${json.data?.registrationNumber}`);
      router.push(`/requests/${id}?submitted=1`);
      router.refresh();
    } catch {
      toast.error("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
  };

  const submitWithException = async () => {
    if (form.exceptionReason.trim().length < 10) {
      toast.error("Alasan pengecualian minimal 10 karakter");
      return;
    }
    setShowIssues(false);
    setSubmitting(true);
    try {
      const id = requestId ?? (await saveDraft(true));
      if (!id) return;
      const res = await fetch(`/api/v1/requests/${id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exceptionReason: form.exceptionReason, force: true }),
      });
      const json = (await res.json()) as { success: boolean; data?: { registrationNumber: string }; error?: string };
      if (!res.ok || !json.success) {
        toast.error("Gagal mengirim pengajuan", json.error);
        return;
      }
      toast.success("Pengajuan dikirim dengan pengecualian", json.data?.registrationNumber ?? "");
      router.push(`/requests/${id}?submitted=1`);
      router.refresh();
    } catch {
      toast.error("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
  };

  const StepIcon = STEPS[step].icon;

  return (
    <div className="space-y-5">
      <Stepper current={step} onJump={(i) => (i < step ? setStep(i) : undefined)} />

      <Card>
        <CardHeader
          title={`Langkah ${step + 1} — ${STEPS[step].label}`}
          description={stepDescription(step, form.requestType)}
          icon={<StepIcon className="size-5" />}
          action={
            requestId ? (
              <Badge tone="green" dot>
                Draft tersimpan
              </Badge>
            ) : (
              <Badge tone="amber" dot>
                Belum disimpan
              </Badge>
            )
          }
        />
        <CardBody>
          {step === 0 ? (
            <StepType form={form} update={update} />
          ) : step === 1 ? (
            <StepProposer form={form} patch={patchProposer} errors={errors} departments={departments} />
          ) : step === 2 ? (
            needsActivity ? (
              <StepActivity form={form} patch={patchActivity} errors={errors} />
            ) : (
              <StepRoomOnlyInfo form={form} patch={patchActivity} />
            )
          ) : step === 3 ? (
            needsActivity ? (
              <StepSchedule form={form} patch={patchSchedule} errors={errors} today={today} />
            ) : (
              <StepScheduleRoomOnly form={form} today={today} />
            )
          ) : step === 4 ? (
            needsRoom ? (
              <StepRooms
                form={form}
                setForm={setForm}
                buildings={buildings}
                rooms={rooms}
                errors={errors}
                policies={policies}
              />
            ) : (
              <Alert tone="slate" icon={<Info className="size-4" />} title="Langkah dilewati">
                Jenis pengajuan &quot;Pengajuan Kegiatan Saja&quot; tidak memerlukan peminjaman ruangan fakultas.
              </Alert>
            )
          ) : step === 5 ? (
            needsActivity ? (
              <StepBudget form={form} patch={patchBudget} errors={errors} />
            ) : (
              <Alert tone="slate" icon={<Info className="size-4" />} title="Langkah dilewati">
                Peminjaman ruangan saja tidak memerlukan rincian anggaran kegiatan.
              </Alert>
            )
          ) : step === 6 ? (
            <StepRequirements form={form} setForm={setForm} />
          ) : step === 7 ? (
            <StepDocuments
              docs={docs}
              setDocs={setDocs}
              ensureRequestId={() => saveDraft(true)}
              maxSizeMb={policies.maxUploadSizeMb}
            />
          ) : (
            <StepConfirm form={form} rooms={rooms} buildings={buildings} docs={docs} requestId={requestId} />
          )}
        </CardBody>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={prev} disabled={step === 0 || saving}>
            <ChevronLeft className="size-4" />
            Kembali
          </Button>
          <Button variant="outline" onClick={() => void saveDraft(false)} loading={saving} disabled={step === 0}>
            <Save className="size-4" />
            Simpan Draft
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>
              Lanjut
              <ChevronRight className="size-4" />
            </Button>
          ) : (
            <Button variant="success" onClick={submit} loading={submitting}>
              {!submitting ? <Send className="size-4" /> : null}
              Kirim Pengajuan
            </Button>
          )}
        </div>
      </div>

      {registrationNumber ? (
        <Alert tone="green" title="Pengajuan terkirim" icon={<CheckCircle2 className="size-4" />}>
          Nomor registrasi Anda: <strong>{registrationNumber}</strong>
        </Alert>
      ) : null}

      <Dialog
        open={showIssues}
        onClose={() => setShowIssues(false)}
        title="Pengajuan belum memenuhi ketentuan sistem"
        description="Periksa temuan berikut. Perbaikan diperlukan sebelum pengajuan dapat dikirim, atau ajukan pengecualian dengan alasan yang tercatat."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowIssues(false)}>
              Kembali Perbaiki
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {issues.map((issue) => (
            <div
              key={`${issue.code}-${issue.message}`}
              className={cn(
                "flex items-start gap-3 rounded-lg border px-3.5 py-2.5 text-sm",
                issue.severity === "ERROR"
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-amber-200 bg-amber-50 text-amber-900",
              )}
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-semibold">{issue.code}</p>
                <p className="mt-0.5 leading-relaxed">{issue.message}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
            <Info className="size-4" />
            Ajukan pengecualian (dicatat pada audit trail)
          </p>
          <p className="mt-1 text-xs text-brand-900/80">
            Pengecualian memerlukan alasan jelas dan tetap diverifikasi administrator.
          </p>
          <Textarea
            className="mt-3"
            value={form.exceptionReason}
            onChange={(e) => update("exceptionReason", e.target.value)}
            placeholder="Contoh: Kegiatan mendesak atas arahan pimpinan fakultas karena menyesuaikan jadwal narasumber internasional."
          />
          <div className="mt-3 flex justify-end">
            <Button onClick={submitWithException} loading={submitting}>
              Kirim dengan Pengecualian
            </Button>
          </div>
        </div>
      </Dialog>

      <p className="text-center text-xs text-slate-500">
        Butuh bantuan? Hubungi Admin Tata Usaha FASILKOM. Ketentuan lead time: TOR minimal{" "}
        {policies.leadTimeTorDays} hari kerja, rapat minimal {policies.leadTimeMeetingDays} hari kerja.
        <Link href="/rooms" className="ml-1 font-semibold text-brand-700 hover:underline">
          Lihat daftar ruangan
        </Link>
      </p>
    </div>
  );
}

function stepDescription(step: number, type: RequestTypeCode): string {
  const typeName = REQUEST_TYPES.find((t) => t.code === type)?.name ?? "";
  switch (step) {
    case 0:
      return "Pilih salah satu dari tiga jenis pengajuan yang dilayani SIPAK.";
    case 1:
      return "Data identitas otomatis diisi dari profil Anda dan dapat dilengkapi.";
    case 2:
      return type === "ROOM_ONLY"
        ? "Isi judul singkat penggunaan ruangan."
        : "Lengkapi informasi kegiatan yang akan dilaksanakan.";
    case 3:
      return type === "ROOM_ONLY"
        ? "Jadwal ditentukan pada langkah peminjaman ruangan."
        : "Tentukan tanggal, jam, dan waktu penggunaan fasilitas. Kegiatan multi-hari didukung.";
    case 4:
      return "Pilih gedung dan ruangan. Ketersediaan diperiksa langsung dan bentrok dicegah otomatis.";
    case 5:
      return "Isi sumber pendanaan dan anggaran. Status persetujuan anggaran hanya dapat diubah administrator.";
    case 6:
      return "Tandai kebutuhan kegiatan beserta kuantitas dan rinciannya.";
    case 7:
      return "Unggah proposal, TOR, rundown, surat pendukung, atau dokumen lainnya (bisa lebih dari satu berkas).";
    default:
      return "Periksa ringkasan pengajuan. Anda dapat kembali ke langkah sebelumnya untuk memperbaiki data.";
  }
}

function Stepper({ current, onJump }: { current: number; onJump: (index: number) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white card-shadow">
      <ol className="flex min-w-max gap-1 overflow-x-auto p-2">
        {STEPS.map((s, index) => {
          const Icon = s.icon;
          const done = index < current;
          const active = index === current;
          return (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => onJump(index)}
                disabled={index > current}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                  active && "bg-brand-700 text-white shadow-sm",
                  done && "bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
                  !active && !done && "text-slate-500 hover:bg-slate-100",
                )}
              >
                {done ? <Check className="size-4" /> : <Icon className="size-4" />}
                <span className="whitespace-nowrap">
                  {index + 1}. {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="h-1 w-full bg-slate-100">
        <div
          className="h-full bg-brand-600 transition-all duration-300"
          style={{ width: `${((current + 1) / STEPS.length) * 100}%` }}
        />
      </div>
    </div>
  );
}

/* ------------------------------ Step 1: Jenis ------------------------------ */

function StepType({
  form,
  update,
}: {
  form: { requestType: RequestTypeCode };
  update: (key: "requestType", value: RequestTypeCode) => void;
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {REQUEST_TYPES.map((type) => {
        const active = form.requestType === type.code;
        return (
          <button
            key={type.code}
            type="button"
            onClick={() => update("requestType", type.code)}
            className={cn(
              "flex flex-col rounded-xl border p-4 text-left transition",
              active
                ? "border-brand-600 bg-brand-50 ring-2 ring-brand-600/20"
                : "border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={cn(
                  "flex size-9 items-center justify-center rounded-lg text-sm font-black",
                  active ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-500",
                )}
              >
                {type.code === "EVENT_ONLY" ? "A" : type.code === "ROOM_ONLY" ? "B" : "C"}
              </span>
              {active ? <CheckCircle2 className="size-5 text-brand-700" /> : null}
            </div>
            <p className="mt-3 text-sm font-bold text-slate-900">{type.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{type.description}</p>
          </button>
        );
      })}
      <div className="lg:col-span-3">
        <Alert tone="blue" icon={<Info className="size-4" />} title="Ketiga jenis pengajuan menggunakan satu sistem registrasi">
          Nomor registrasi dibuat otomatis dengan format <strong>SIPAK/TAHUN/NOMOR URUT</strong> (contoh SIPAK/2026/00001)
          saat pengajuan dikirim.
        </Alert>
      </div>
    </div>
  );
}

/* ---------------------------- Step 2: Pengusul ---------------------------- */

function StepProposer({
  form,
  patch,
  errors,
  departments,
}: {
  form: { proposer: Record<string, string> };
  patch: (key: string, value: string) => void;
  errors: Record<string, string>;
  departments: { code: string; name: string }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nama pengusul" required error={errors.proposerName}>
        <Input value={form.proposer.proposerName} onChange={(e) => patch("proposerName", e.target.value)} invalid={Boolean(errors.proposerName)} />
      </Field>
      <Field label="NIP / NIM">
        <Input value={form.proposer.proposerNipNim} onChange={(e) => patch("proposerNipNim", e.target.value)} placeholder="E31211234 / 198503102010121001" />
      </Field>
      <Field label="Email" required error={errors.proposerEmail}>
        <Input type="email" value={form.proposer.proposerEmail} onChange={(e) => patch("proposerEmail", e.target.value)} invalid={Boolean(errors.proposerEmail)} />
      </Field>
      <Field label="Nomor telepon">
        <Input value={form.proposer.proposerPhone} onChange={(e) => patch("proposerPhone", e.target.value)} placeholder="08xxxxxxxxxx" />
      </Field>
      <Field label="Program studi" hint="Pilih dari master data atau ketik manual">
        <Select value={departments.some((d) => d.name === form.proposer.programStudi) ? form.proposer.programStudi : ""} onChange={(e) => patch("programStudi", e.target.value)}>
          <option value="">— Lainnya / ketik manual —</option>
          {departments.map((d) => (
            <option key={d.code} value={d.name}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Unit / organisasi penyelenggara">
        <Input value={form.proposer.unitOrganization} onChange={(e) => patch("unitOrganization", e.target.value)} placeholder="HMIF / Program Studi / Unit TIK" />
      </Field>
      <Field label="Nama penanggung jawab">
        <Input value={form.proposer.responsibleName} onChange={(e) => patch("responsibleName", e.target.value)} />
      </Field>
      <Field label="Kontak penanggung jawab">
        <Input value={form.proposer.responsibleContact} onChange={(e) => patch("responsibleContact", e.target.value)} placeholder="Nomor telepon / email" />
      </Field>
      <div className="sm:col-span-2">
        <Alert tone="slate" icon={<Info className="size-4" />}>
          Data identitas otomatis diisi dari profil Anda. Lengkapi bila pengajuan dilakukan atas nama unit atau
          organisasi tertentu.
        </Alert>
      </div>
    </div>
  );
}

/* ---------------------------- Step 3: Kegiatan ---------------------------- */

function StepActivity({
  form,
  patch,
  errors,
}: {
  form: { activity: Record<string, string | number> };
  patch: (key: string, value: string | number) => void;
  errors: Record<string, string>;
}) {
  const a = form.activity;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nama kegiatan" required error={errors.name} className="sm:col-span-2">
        <Input value={String(a.name)} onChange={(e) => patch("name", e.target.value)} invalid={Boolean(errors.name)} placeholder="Contoh: Seminar Nasional AI untuk Pendidikan" />
      </Field>
      <Field label="Jenis kegiatan" required>
        <Select value={String(a.activityType)} onChange={(e) => patch("activityType", e.target.value)}>
          {Object.entries(ACTIVITY_TYPE_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Penyelenggara" required error={errors.organizer}>
        <Input value={String(a.organizer)} onChange={(e) => patch("organizer", e.target.value)} invalid={Boolean(errors.organizer)} placeholder="HMIF / Program Studi Informatika" />
      </Field>
      <Field label="Deskripsi kegiatan" className="sm:col-span-2">
        <Textarea value={String(a.description)} onChange={(e) => patch("description", e.target.value)} placeholder="Jelaskan latar belakang singkat dan gambaran pelaksanaan kegiatan" />
      </Field>
      <Field label="Tujuan kegiatan" className="sm:col-span-2">
        <Textarea value={String(a.objectives)} onChange={(e) => patch("objectives", e.target.value)} />
      </Field>
      <Field label="Sasaran peserta">
        <Input value={String(a.targetParticipants)} onChange={(e) => patch("targetParticipants", e.target.value)} placeholder="Mahasiswa semester 1-4, dosen, umum" />
      </Field>
      <Field label="Jumlah peserta" required error={errors.participantCount}>
        <Input type="number" min={0} value={Number(a.participantCount)} onChange={(e) => patch("participantCount", Number(e.target.value))} invalid={Boolean(errors.participantCount)} />
      </Field>
      <Field label="Nama narasumber" error={errors.speakerName}>
        <Input value={String(a.speakerName)} onChange={(e) => patch("speakerName", e.target.value)} invalid={Boolean(errors.speakerName)} />
      </Field>
      <Field label="Instansi narasumber">
        <Input value={String(a.speakerInstitution)} onChange={(e) => patch("speakerInstitution", e.target.value)} />
      </Field>
      <Field label="Status kepastian narasumber" required hint="Kegiatan dengan narasumber wajib memiliki status kepastian">
        <Select value={String(a.speakerStatus)} onChange={(e) => patch("speakerStatus", e.target.value)}>
          {SPEAKER_STATUSES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Honor narasumber (Rp)">
        <Input type="number" min={0} step={1000} value={Number(a.speakerHonorarium)} onChange={(e) => patch("speakerHonorarium", Number(e.target.value))} />
      </Field>
      <Field label="Nama PIC pelaporan" hint="Wajib bila kegiatan hari kerja tanpa panitia">
        <Input value={String(a.picName)} onChange={(e) => patch("picName", e.target.value)} />
      </Field>
      <Field label="Kontak PIC">
        <Input value={String(a.picPhone)} onChange={(e) => patch("picPhone", e.target.value)} />
      </Field>
      <Field label="Keterangan tambahan" className="sm:col-span-2">
        <Textarea value={String(a.notes)} onChange={(e) => patch("notes", e.target.value)} />
      </Field>
    </div>
  );
}

function StepRoomOnlyInfo({
  form,
  patch,
}: {
  form: { activity: Record<string, string | number> };
  patch: (key: string, value: string | number) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Judul / tujuan penggunaan ruangan" required className="sm:col-span-2">
        <Input value={String(form.activity.name)} onChange={(e) => patch("name", e.target.value)} placeholder="Contoh: Rapat koordinasi tim riset" />
      </Field>
      <Field label="Jenis kegiatan terkait">
        <Select value={String(form.activity.activityType)} onChange={(e) => patch("activityType", e.target.value)}>
          {Object.entries(ACTIVITY_TYPE_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Perkiraan jumlah peserta">
        <Input type="number" min={0} value={Number(form.activity.participantCount)} onChange={(e) => patch("participantCount", Number(e.target.value))} />
      </Field>
      <div className="sm:col-span-2">
        <Alert tone="blue" icon={<Info className="size-4" />}>
          Pengajuan peminjaman ruangan saja tidak memerlukan proposal. Jadwal dan ruangan diisi pada langkah berikutnya.
        </Alert>
      </div>
    </div>
  );
}

/* ----------------------------- Step 4: Jadwal ----------------------------- */

function StepSchedule({
  form,
  patch,
  errors,
  today,
}: {
  form: { schedule: Record<string, string>; activity: { activityType: string; participantCount: number } };
  patch: (key: string, value: string) => void;
  errors: Record<string, string>;
  today: string;
}) {
  const s = form.schedule;
  const multiDay = Boolean(s.endDate && s.endDate !== s.startDate);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Tanggal kegiatan" required error={errors.startDate}>
          <Input type="date" min={today} value={s.startDate} onChange={(e) => patch("startDate", e.target.value)} invalid={Boolean(errors.startDate)} />
        </Field>
        <Field label="Tanggal selesai (multi-hari)" error={errors.endDate}>
          <Input type="date" min={s.startDate || today} value={s.endDate} onChange={(e) => patch("endDate", e.target.value)} invalid={Boolean(errors.endDate)} />
        </Field>
        <Field label="Jam mulai" required error={errors.startTime}>
          <Input type="time" value={s.startTime} onChange={(e) => patch("startTime", e.target.value)} invalid={Boolean(errors.startTime)} />
        </Field>
        <Field label="Jam selesai" required error={errors.endTime}>
          <Input type="time" value={s.endTime} onChange={(e) => patch("endTime", e.target.value)} invalid={Boolean(errors.endTime)} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Tanggal persiapan (gladi/setting)">
          <Input type="date" min={today} value={s.prepDate} onChange={(e) => patch("prepDate", e.target.value)} />
        </Field>
        <Field label="Tanggal penggunaan fasilitas">
          <Input type="date" min={today} value={s.facilityDate} onChange={(e) => patch("facilityDate", e.target.value)} />
        </Field>
        <Field label="Waktu mulai penggunaan fasilitas">
          <Input type="time" value={s.facilityStart} onChange={(e) => patch("facilityStart", e.target.value)} />
        </Field>
        <Field label="Waktu selesai penggunaan fasilitas">
          <Input type="time" value={s.facilityEnd} onChange={(e) => patch("facilityEnd", e.target.value)} />
        </Field>
      </div>

      <Field label="Keterangan jadwal" className="w-full">
        <Textarea value={s.scheduleNotes} onChange={(e) => patch("scheduleNotes", e.target.value)} placeholder="Contoh: setting ruangan dilakukan H-1 pukul 15.00" />
      </Field>

      {multiDay ? (
        <Alert tone="blue" icon={<CalendarDays className="size-4" />} title="Kegiatan multi-hari terdeteksi">
          Kegiatan berlangsung {formatTanggal(s.startDate)} sampai {formatTanggal(s.endDate)}. Tambahkan satu baris
          peminjaman ruangan untuk setiap hari pada langkah berikutnya.
        </Alert>
      ) : null}
    </div>
  );
}

function StepScheduleRoomOnly({ form, today }: { form: { bookings: BookingDraft[] }; today: string }) {
  return (
    <Alert tone="slate" icon={<Info className="size-4" />} title="Jadwal diisi bersama peminjaman ruangan">
      Pada jenis pengajuan ini, tanggal dan jam ditentukan per ruangan pada langkah berikutnya (mulai {today}).
      {form.bookings.length > 0 ? ` Saat ini ${form.bookings.length} baris jadwal telah disiapkan.` : ""}
    </Alert>
  );
}

/* --------------------------- Step 5: Ruangan ---------------------------- */

function StepRooms({
  form,
  setForm,
  buildings,
  rooms,
  errors,
  policies,
}: {
  form: { bookings: BookingDraft[]; schedule: Record<string, string>; activity: { participantCount: number; name: string } };
  setForm: React.Dispatch<React.SetStateAction<any>>;
  buildings: MetaBuilding[];
  rooms: MetaRoom[];
  errors: Record<string, string>;
  policies: { maxUploadSizeMb: number };
}) {
  void policies;
  const [buildingId, setBuildingId] = useState<string>("");
  const [availability, setAvailability] = useState<AvailabilityRoom[]>([]);
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(form.schedule.startDate || todayInJakarta());

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date });
      if (buildingId) params.set("buildingId", buildingId);
      const res = await fetch(`/api/v1/rooms/availability?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { data?: { items: AvailabilityRoom[] } };
      setAvailability(json.data?.items ?? []);
    } catch {
      setAvailability([]);
    } finally {
      setLoading(false);
    }
  }, [date, buildingId]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  const addBooking = (room: AvailabilityRoom, range?: { start: string; end: string }) => {
    const newBooking: BookingDraft = {
      key: uid(),
      roomId: room.id,
      bookingDate: date,
      startTime: range?.start ?? form.schedule.startTime ?? "08:00",
      endTime: range?.end ?? form.schedule.endTime ?? "10:00",
      participantCount: form.activity.participantCount || 0,
      purpose: form.activity.name || "",
      facilitiesNeeded: [],
      notes: "",
    };
    setForm((prev: typeof form) => ({ ...prev, bookings: [...prev.bookings, newBooking] }));
  };

  const updateBooking = (key: string, patch: Partial<BookingDraft>) =>
    setForm((prev: typeof form) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.key === key ? { ...b, ...patch } : b)),
    }));

  const removeBooking = (key: string) =>
    setForm((prev: typeof form) => ({ ...prev, bookings: prev.bookings.filter((b) => b.key !== key) }));

  const roomName = (id: string) => rooms.find((r) => r.id === id)?.name ?? "-";
  const roomCapacity = (id: string) => rooms.find((r) => r.id === id)?.capacity ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Filter gedung">
          <Select value={buildingId} onChange={(e) => setBuildingId(e.target.value)}>
            <option value="">Semua gedung</option>
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tanggal penggunaan">
          <Input type="date" value={date} min={todayInJakarta()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <div className="flex items-end">
          <Button variant="secondary" onClick={() => void loadAvailability()} loading={loading} className="w-full">
            Perbarui ketersediaan
          </Button>
        </div>
      </div>

      {errors.bookings ? <Alert tone="red">{errors.bookings}</Alert> : null}

      <div>
        <h3 className="mb-2 text-sm font-bold text-slate-800">
          Kalender ketersediaan langsung — {formatTanggal(date)}
        </h3>
        {loading ? (
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
            <Loader2 className="size-4 animate-spin" /> Memuat ketersediaan ruangan…
          </div>
        ) : availability.length === 0 ? (
          <Alert tone="amber" icon={<AlertTriangle className="size-4" />}>
            Tidak ada ruangan aktif pada filter ini.
          </Alert>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {availability.map((room) => {
              const tooSmall = form.activity.participantCount > room.capacity;
              return (
                <div
                  key={room.id}
                  className={cn(
                    "rounded-lg border p-3 transition",
                    tooSmall ? "border-amber-200 bg-amber-50/40" : "border-slate-200 bg-white hover:border-brand-300",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{room.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {room.buildingName} · Lt. {room.floor} ·{" "}
                        {ROOM_TYPES.find((t) => t.code === room.roomType)?.label ?? room.roomType}
                      </p>
                    </div>
                    <Badge tone={tooSmall ? "amber" : "green"}>
                      <Users className="mr-1 size-3" />
                      {room.capacity} orang
                    </Badge>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1">
                    {room.slots.length === 0 ? (
                      <Badge tone="green">Tersedia sepanjang jam operasional</Badge>
                    ) : (
                      room.slots.map((slot, i) => (
                        <Badge key={`${slot.start}-${i}`} tone={slot.status === "BLOCKED" ? "red" : "amber"}>
                          {slot.start}–{slot.end} {slot.status === "BLOCKED" ? "diblokir" : "terisi"}
                        </Badge>
                      ))
                    )}
                  </div>

                  {room.freeRanges.length > 0 ? (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {room.freeRanges.map((range) => (
                        <button
                          key={`${range.start}-${range.end}`}
                          type="button"
                          onClick={() => addBooking(room, range)}
                          className="rounded-md border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-800 transition hover:bg-brand-100"
                        >
                          + {range.start}–{range.end}
                        </button>
                      ))}
                      <span className="text-[11px] text-slate-400">
                        {room.operationalStart}–{room.operationalEnd} WIB
                      </span>
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] font-semibold text-rose-600">Ruangan penuh pada tanggal ini</p>
                  )}

                  {tooSmall ? (
                    <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                      Kapasitas kurang untuk {form.activity.participantCount} peserta. Sistem akan menolak bila tetap dipilih.
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">Ruangan yang dipilih ({form.bookings.length})</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setForm((prev: typeof form) => ({
                ...prev,
                bookings: [
                  ...prev.bookings,
                  {
                    key: uid(),
                    roomId: "",
                    bookingDate: date,
                    startTime: "08:00",
                    endTime: "10:00",
                    participantCount: form.activity.participantCount || 0,
                    purpose: form.activity.name || "",
                    facilitiesNeeded: [],
                    notes: "",
                  },
                ],
              }))
            }
          >
            <Plus className="size-4" />
            Tambah manual
          </Button>
        </div>

        {form.bookings.length === 0 ? (
          <Alert tone="slate" icon={<Building2 className="size-4" />}>
            Belum ada ruangan dipilih. Klik salah satu rentang waktu tersedia di atas atau tambahkan manual.
          </Alert>
        ) : (
          form.bookings.map((b, index) => (
            <div key={b.key} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Peminjaman #{index + 1}</p>
                <button
                  type="button"
                  onClick={() => removeBooking(b.key)}
                  className="rounded-md p-1 text-rose-600 transition hover:bg-rose-50"
                  aria-label="Hapus baris peminjaman"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Ruangan" required error={errors[`booking-${index}-room`]}>
                  <Select value={b.roomId} onChange={(e) => updateBooking(b.key, { roomId: e.target.value })}>
                    <option value="">— Pilih ruangan —</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.capacity} orang) — {buildings.find((x) => x.id === r.buildingId)?.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Tanggal" required error={errors[`booking-${index}-date`]}>
                  <Input type="date" min={todayInJakarta()} value={b.bookingDate} onChange={(e) => updateBooking(b.key, { bookingDate: e.target.value })} />
                </Field>
                <Field label="Jam mulai" required>
                  <Input type="time" value={b.startTime} onChange={(e) => updateBooking(b.key, { startTime: e.target.value })} />
                </Field>
                <Field label="Jam selesai" required error={errors[`booking-${index}-time`]}>
                  <Input type="time" value={b.endTime} onChange={(e) => updateBooking(b.key, { endTime: e.target.value })} invalid={Boolean(errors[`booking-${index}-time`])} />
                </Field>
                <Field label="Jumlah peserta" hint={b.roomId ? `Kapasitas ${roomName(b.roomId)}: ${roomCapacity(b.roomId)} orang` : undefined}>
                  <Input type="number" min={0} value={b.participantCount} onChange={(e) => updateBooking(b.key, { participantCount: Number(e.target.value) })} />
                </Field>
                <Field label="Tujuan penggunaan" className="sm:col-span-2 lg:col-span-3">
                  <Input value={b.purpose} onChange={(e) => updateBooking(b.key, { purpose: e.target.value })} />
                </Field>
                <Field label="Kebutuhan fasilitas" className="sm:col-span-2 lg:col-span-4">
                  <Input
                    value={b.facilitiesNeeded.join(", ")}
                    onChange={(e) => updateBooking(b.key, { facilitiesNeeded: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })}
                    placeholder="Proyektor, sound system, 60 kursi (pisahkan dengan koma)"
                  />
                </Field>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------------------- Step 6: Anggaran ---------------------------- */

function StepBudget({
  form,
  patch,
  errors,
}: {
  form: { budget: Record<string, string | number> };
  patch: (key: string, value: string | number) => void;
  errors: Record<string, string>;
}) {
  const b = form.budget;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sumber pendanaan" required>
          <Select value={String(b.fundingSource)} onChange={(e) => patch("fundingSource", e.target.value)}>
            {FUNDING_SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Status ketersediaan dana"
          hint="Status persetujuan anggaran hanya dapat diubah oleh administrator"
        >
          <Select value={String(b.fundStatus)} onChange={(e) => patch("fundStatus", e.target.value)}>
            {FUND_STATUSES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Estimasi anggaran (Rp)" required error={errors.amount}>
          <Input type="number" min={0} step={1000} value={Number(b.estimatedAmount)} onChange={(e) => patch("estimatedAmount", Number(e.target.value))} />
          <p className="mt-1 text-xs font-semibold text-slate-500">{formatRupiah(Number(b.estimatedAmount))}</p>
        </Field>
        <Field label="Anggaran yang diajukan (Rp)" required>
          <Input type="number" min={0} step={1000} value={Number(b.requestedAmount)} onChange={(e) => patch("requestedAmount", Number(e.target.value))} />
          <p className="mt-1 text-xs font-semibold text-slate-500">{formatRupiah(Number(b.requestedAmount))}</p>
        </Field>
      </div>
      <Field label="Keterangan anggaran">
        <Textarea value={String(b.notes)} onChange={(e) => patch("notes", e.target.value)} placeholder="Rincian komponen anggaran, catatan ketersediaan dana, atau kebutuhan persetujuan tambahan" />
      </Field>
      <Alert tone="amber" icon={<Info className="size-4" />} title="Bila dana belum tersedia">
        Pengajuan tetap tersimpan dan akan berstatus <strong>Menunggu Anggaran</strong>. Sistem tidak melakukan
        pencairan dana atau transaksi keuangan — pencatatan realisasi dilakukan administrator setelah proses keuangan
        resmi fakultas.
      </Alert>
    </div>
  );
}

/* ------------------------- Step 7: Kebutuhan ------------------------- */

function StepRequirements({
  form,
  setForm,
}: {
  form: { requirements: RequirementDraft[] };
  setForm: React.Dispatch<React.SetStateAction<any>>;
}) {
  const toggle = (code: string) => {
    setForm((prev: typeof form) => {
      const exists = prev.requirements.find((r) => r.requirementType === code);
      if (exists) {
        return { ...prev, requirements: prev.requirements.filter((r) => r.requirementType !== code) };
      }
      return {
        ...prev,
        requirements: [
          ...prev.requirements,
          { key: uid(), requirementType: code, quantity: 1, unit: defaultUnit(code), details: {}, notes: "" },
        ],
      };
    });
  };

  const patchRequirement = (key: string, patch: Partial<RequirementDraft>) =>
    setForm((prev: typeof form) => ({
      ...prev,
      requirements: prev.requirements.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    }));

  const patchDetail = (key: string, detailKey: string, value: string) =>
    setForm((prev: typeof form) => ({
      ...prev,
      requirements: prev.requirements.map((r) =>
        r.key === key ? { ...r, details: { ...r.details, [detailKey]: value } } : r,
      ),
    }));

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {REQUIREMENT_TYPES.map((type) => {
          const checked = form.requirements.some((r) => r.requirementType === type.code);
          return (
            <div
              key={type.code}
              className={cn(
                "rounded-lg border px-3 py-2.5 transition",
                checked ? "border-brand-400 bg-brand-50" : "border-slate-200 bg-white hover:border-slate-300",
              )}
            >
              <Checkbox
                checked={checked}
                onChange={() => toggle(type.code)}
                label={<span className="font-semibold text-slate-800">{type.label}</span>}
              />
            </div>
          );
        })}
      </div>

      {form.requirements.length === 0 ? (
        <Alert tone="slate" icon={<ListChecks className="size-4" />}>
          Belum ada kebutuhan ditandai. Tandai kebutuhan yang diperlukan agar admin dapat menyiapkannya.
        </Alert>
      ) : (
        <div className="space-y-3">
          {form.requirements.map((r) => {
            const fields = DETAIL_FIELDS[r.requirementType] ?? [];
            const label = REQUIREMENT_TYPES.find((t) => t.code === r.requirementType)?.label ?? r.requirementType;
            return (
              <div key={r.key} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-800">{label}</p>
                  <button
                    type="button"
                    onClick={() => toggle(r.requirementType)}
                    className="rounded-md p-1 text-slate-400 transition hover:bg-slate-200 hover:text-rose-600"
                    aria-label={`Hapus kebutuhan ${label}`}
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Kuantitas">
                    <Input type="number" min={0} value={r.quantity} onChange={(e) => patchRequirement(r.key, { quantity: Number(e.target.value) })} />
                  </Field>
                  <Field label="Satuan">
                    <Input value={r.unit} onChange={(e) => patchRequirement(r.key, { unit: e.target.value })} placeholder="box / orang / unit" />
                  </Field>
                  {fields.map((f) => (
                    <Field key={f.key} label={f.label}>
                      <Input
                        value={r.details[f.key] ?? ""}
                        onChange={(e) => patchDetail(r.key, f.key, e.target.value)}
                        placeholder={f.placeholder}
                      />
                    </Field>
                  ))}
                  <Field label="Catatan" className="sm:col-span-2 lg:col-span-4">
                    <Input value={r.notes} onChange={(e) => patchRequirement(r.key, { notes: e.target.value })} />
                  </Field>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function defaultUnit(code: string) {
  switch (code) {
    case "KONSUMSI":
      return "box";
    case "TRANSPORTASI":
      return "kendaraan";
    case "NARASUMBER":
    case "MODERATOR":
    case "FASILITATOR":
      return "orang";
    case "PERALATAN":
    case "ALAT_BAHAN":
      return "unit";
    default:
      return "paket";
  }
}

/* --------------------------- Step 8: Dokumen --------------------------- */

function StepDocuments({
  docs,
  setDocs,
  ensureRequestId,
  maxSizeMb,
}: {
  docs: UploadedDoc[];
  setDocs: React.Dispatch<React.SetStateAction<UploadedDoc[]>>;
  ensureRequestId: () => Promise<string | null>;
  maxSizeMb: number;
}) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [documentType, setDocumentType] = useState("PROPOSAL");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const upload = async () => {
    if (!file) {
      toast.error("Pilih berkas terlebih dahulu");
      return;
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      toast.error("Ukuran berkas melebihi batas", `Maksimal ${maxSizeMb} MB`);
      return;
    }
    setUploading(true);
    try {
      const id = await ensureRequestId();
      if (!id) {
        toast.error("Gagal menyimpan draft", "Dokumen hanya dapat diunggah setelah draft tersimpan");
        return;
      }
      const form = new FormData();
      form.set("file", file);
      form.set("documentType", documentType);
      form.set("title", title.trim() || file.name.replace(/\.[^.]+$/, ""));
      form.set("note", note);

      const res = await fetch(`/api/v1/requests/${id}/documents`, { method: "POST", body: form });
      const json = (await res.json()) as { success: boolean; data?: { document: UploadedDoc }; error?: string };
      if (!res.ok || !json.success) {
        toast.error("Gagal mengunggah dokumen", json.error ?? await extractApiError(res));
        return;
      }
      const doc = json.data!.document;
      setDocs((prev) => [...prev, doc]);
      toast.success("Dokumen terunggah", `${doc.title} versi ${doc.version}`);
      setFile(null);
      setTitle("");
      setNote("");
    } catch {
      toast.error("Gagal terhubung ke server");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Jenis dokumen" required>
          <Select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
            {DOCUMENT_TYPES.map((d) => (
              <option key={d.code} value={d.code}>
                {d.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Judul dokumen" className="lg:col-span-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Proposal Seminar AI 2026" />
        </Field>
        <Field label="Catatan (opsional)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Field label="Berkas" required className="lg:col-span-3" hint={`Format: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, PNG, JPG, ZIP. Maksimal ${maxSizeMb} MB.`}>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-600 transition hover:border-brand-400 hover:bg-brand-50/40">
            <Upload className="size-4 shrink-0 text-brand-600" />
            <span className="min-w-0 truncate">{file ? file.name : "Klik untuk memilih berkas"}</span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip,.txt"
            />
          </label>
        </Field>
        <div className="flex items-end">
          <Button onClick={upload} loading={uploading} className="w-full">
            {!uploading ? <Upload className="size-4" /> : null}
            Unggah
          </Button>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-bold text-slate-800">Dokumen terunggah ({docs.length})</h3>
        {docs.length === 0 ? (
          <Alert tone="slate" icon={<FileText className="size-4" />}>
            Belum ada dokumen diunggah. Pengajuan kegiatan wajib melampirkan Proposal atau TOR. Dokumen disimpan pada
            penyimpanan privat dan hanya dapat diunduh oleh pihak berwenang.
          </Alert>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">{d.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {DOCUMENT_TYPES.find((t) => t.code === d.documentType)?.label ?? d.documentType} · v{d.version} ·{" "}
                    {(d.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                </div>
                <Badge tone="green">Tersimpan</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Alert tone="blue" icon={<Info className="size-4" />} title="Versioning dokumen aktif">
        Mengunggah dokumen dengan jenis dan judul yang sama akan membuat versi baru. Berkas versi lama tetap tersimpan
        untuk keperluan audit dan penelusuran revisi.
      </Alert>
    </div>
  );
}

/* -------------------------- Step 9: Konfirmasi -------------------------- */

function StepConfirm({
  form,
  rooms,
  buildings,
  docs,
  requestId,
}: {
  form: any;
  rooms: MetaRoom[];
  buildings: MetaBuilding[];
  docs: UploadedDoc[];
  requestId: string | null;
}) {
  const roomLabel = (id: string) => {
    const room = rooms.find((r) => r.id === id);
    if (!room) return "-";
    const building = buildings.find((b) => b.id === room.buildingId);
    return `${room.name} (${building?.name ?? ""}, kapasitas ${room.capacity})`;
  };

  return (
    <div className="space-y-4">
      {!requestId ? (
        <Alert tone="amber" icon={<AlertTriangle className="size-4" />}>
          Draft belum tersimpan. Klik &quot;Simpan Draft&quot; atau &quot;Kirim Pengajuan&quot; untuk menyimpan data ke
          basis data.
        </Alert>
      ) : null}

      <SummarySection title="Jenis Pengajuan">
        <SummaryRow label="Jenis">{REQUEST_TYPES.find((t: any) => t.code === form.requestType)?.name}</SummaryRow>
      </SummarySection>

      <SummarySection title="Identitas Pengusul">
        <SummaryRow label="Nama">{form.proposer.proposerName}</SummaryRow>
        <SummaryRow label="NIP/NIM">{form.proposer.proposerNipNim || "-"}</SummaryRow>
        <SummaryRow label="Email">{form.proposer.proposerEmail}</SummaryRow>
        <SummaryRow label="Telepon">{form.proposer.proposerPhone || "-"}</SummaryRow>
        <SummaryRow label="Program studi">{form.proposer.programStudi || "-"}</SummaryRow>
        <SummaryRow label="Unit/organisasi">{form.proposer.unitOrganization || "-"}</SummaryRow>
        <SummaryRow label="Penanggung jawab">
          {form.proposer.responsibleName} ({form.proposer.responsibleContact || "-"})
        </SummaryRow>
      </SummarySection>

      {form.requestType !== "ROOM_ONLY" ? (
        <SummarySection title="Informasi Kegiatan">
          <SummaryRow label="Nama kegiatan">{form.activity.name}</SummaryRow>
          <SummaryRow label="Jenis">{ACTIVITY_TYPE_LABELS[form.activity.activityType]}</SummaryRow>
          <SummaryRow label="Penyelenggara">{form.activity.organizer || "-"}</SummaryRow>
          <SummaryRow label="Sasaran peserta">{form.activity.targetParticipants || "-"}</SummaryRow>
          <SummaryRow label="Jumlah peserta">{form.activity.participantCount}</SummaryRow>
          <SummaryRow label="Narasumber">
            {form.activity.speakerName || "-"} ({SPEAKER_STATUSES.find((s) => s.code === form.activity.speakerStatus)?.label})
          </SummaryRow>
          <SummaryRow label="PIC pelaporan">{form.activity.picName || "-"}</SummaryRow>
          <SummaryRow label="Deskripsi">{form.activity.description || "-"}</SummaryRow>
        </SummarySection>
      ) : null}

      <SummarySection title="Jadwal">
        {form.requestType !== "ROOM_ONLY" ? (
          <>
            <SummaryRow label="Tanggal kegiatan">
              {form.schedule.startDate ? formatTanggal(form.schedule.startDate) : "-"}
              {form.schedule.endDate && form.schedule.endDate !== form.schedule.startDate
                ? ` s.d. ${formatTanggal(form.schedule.endDate)}`
                : ""}
            </SummaryRow>
            <SummaryRow label="Jam">{form.schedule.startTime} – {form.schedule.endTime} WIB</SummaryRow>
            <SummaryRow label="Tanggal persiapan">{form.schedule.prepDate ? formatTanggal(form.schedule.prepDate) : "-"}</SummaryRow>
            <SummaryRow label="Penggunaan fasilitas">
              {form.schedule.facilityDate
                ? `${formatTanggal(form.schedule.facilityDate)} ${form.schedule.facilityStart || ""}–${form.schedule.facilityEnd || ""}`
                : "-"}
            </SummaryRow>
          </>
        ) : (
          <SummaryRow label="Jadwal">Diisi per ruangan pada daftar peminjaman</SummaryRow>
        )}
      </SummarySection>

      {form.requestType !== "EVENT_ONLY" ? (
        <SummarySection title={`Peminjaman Ruangan (${form.bookings.length})`}>
          {form.bookings.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada ruangan yang dipinjam.</p>
          ) : (
            <ul className="space-y-1.5">
              {form.bookings.map((b: BookingDraft, i: number) => (
                <li key={b.key} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                  <p className="font-semibold text-slate-800">
                    {i + 1}. {roomLabel(b.roomId)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {formatTanggal(b.bookingDate)} · {b.startTime}–{b.endTime} WIB · {b.participantCount} peserta
                  </p>
                  {b.facilitiesNeeded.length > 0 ? (
                    <p className="text-xs text-slate-500">Fasilitas: {b.facilitiesNeeded.join(", ")}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SummarySection>
      ) : null}

      {form.requestType !== "ROOM_ONLY" ? (
        <SummarySection title="Anggaran">
          <SummaryRow label="Sumber pendanaan">{form.budget.fundingSource}</SummaryRow>
          <SummaryRow label="Status dana">{FUND_STATUSES.find((s) => s.code === form.budget.fundStatus)?.label}</SummaryRow>
          <SummaryRow label="Estimasi">{formatRupiah(form.budget.estimatedAmount)}</SummaryRow>
          <SummaryRow label="Diajukan">{formatRupiah(form.budget.requestedAmount)}</SummaryRow>
          <SummaryRow label="Keterangan">{form.budget.notes || "-"}</SummaryRow>
        </SummarySection>
      ) : null}

      <SummarySection title={`Kebutuhan Kegiatan (${form.requirements.length})`}>
        {form.requirements.length === 0 ? (
          <p className="text-sm text-slate-500">Tidak ada kebutuhan tambahan.</p>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {form.requirements.map((r: RequirementDraft) => (
              <li key={r.key} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <p className="font-semibold text-slate-800">
                  {REQUIREMENT_TYPES.find((t) => t.code === r.requirementType)?.label}: {r.quantity} {r.unit}
                </p>
                {Object.entries(r.details).filter(([, v]) => v).length > 0 ? (
                  <p className="text-slate-600">
                    {Object.entries(r.details)
                      .filter(([, v]) => v)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(" · ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SummarySection>

      <SummarySection title={`Dokumen (${docs.length})`}>
        {docs.length === 0 ? (
          <p className="text-sm text-amber-700">Belum ada dokumen diunggah.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center gap-2 text-slate-700">
                <CheckCircle2 className="size-4 text-emerald-600" />
                {d.title} <span className="text-xs text-slate-500">({d.documentType} v{d.version})</span>
              </li>
            ))}
          </ul>
        )}
      </SummarySection>

      {form.exceptionReason ? (
        <Alert tone="amber" title="Permintaan pengecualian tercatat">
          {form.exceptionReason}
        </Alert>
      ) : null}
    </div>
  );
}

function SummarySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200">
      <header className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      </header>
      <div className="space-y-2 px-4 py-3">{children}</div>
    </section>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 text-sm sm:grid-cols-[12rem_1fr]">
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="break-words text-slate-800">{children || "-"}</dd>
    </div>
  );
}
