"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Coins,
  Download,
  FileEdit,
  FileText,
  History,
  Info,
  ListChecks,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  DetailGrid,
  EmptyState,
  Field,
  Input,
  KeyValue,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/dialog";
import { Tabs } from "@/components/ui/tabs";
import { extractApiError, useToast } from "@/components/ui/toast";
import {
  BookingStatusBadge,
  FundStatusBadge,
  RequestStatusBadge,
  RequestTypeBadge,
  RequirementStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/status-badge";
import { ACTIVITY_TYPE_LABELS, DOCUMENT_TYPES, FUND_STATUSES, REQUEST_TYPES, ROOM_TYPES, SPEAKER_STATUSES, TASK_TYPE_LABELS } from "@/lib/constants";
import { ALL_STATUSES, STATUS_META, canTransition, type RequestStatus } from "@/lib/workflows/status";
import { cn, formatAngka, formatJam, formatRupiah, formatTanggal, formatTanggalPanjang, formatTanggalWaktu, relativeTime } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type DetailPayload = {
  request: any;
  activity: any;
  budget: any;
  bookings: { booking: any; room: any; building: any }[];
  requirements: any[];
  documents: any[];
  committees: { id: string; name: string; description: string | null; members: any[] }[];
  approvals: any[];
  comments: any[];
  tasks: any[];
  proposer: any;
};

type DialogState =
  | { kind: "none" }
  | { kind: "cancel" }
  | { kind: "revision" }
  | { kind: "reject" }
  | { kind: "status"; target: RequestStatus }
  | { kind: "budget" }
  | { kind: "upload" }
  | { kind: "task" }
  | { kind: "exception" };

export function RequestDetail({
  requestId,
  initial,
  canAdmin,
  canFacility,
}: {
  requestId: string;
  initial: DetailPayload;
  canAdmin: boolean;
  canFacility: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<DetailPayload>(initial);
  const [tab, setTab] = useState("ringkasan");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [budgetForm, setBudgetForm] = useState({ approvedAmount: 0, fundStatus: "AVAILABLE" });
  const [uploadForm, setUploadForm] = useState({ documentType: "PROPOSAL", title: "", note: "", file: null as File | null });
  const [taskForm, setTaskForm] = useState({ title: "", taskType: "MEMERIKSA_TOR", dueDate: "", notes: "" });

  const request = data.request;
  const status = request.status as RequestStatus;

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/requests/${requestId}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { data: DetailPayload };
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  const loadTimeline = useCallback(async () => {
    const res = await fetch(`/api/v1/requests/${requestId}/timeline`, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { data: { events: any[] } };
      setTimeline(json.data.events ?? []);
    }
  }, [requestId]);

  const loadIssues = useCallback(async () => {
    const res = await fetch(`/api/v1/requests/${requestId}/issues`, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { data: { issues: any[] } };
      setIssues(json.data.issues ?? []);
    }
  }, [requestId]);

  useEffect(() => {
    void loadTimeline();
    void loadIssues();
  }, [loadTimeline, loadIssues]);

  const act = async (url: string, body: unknown, successMessage: string) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string; details?: any } | null;
        toast.error("Tindakan gagal", json?.error ?? (await extractApiError(res)));
        if (json?.details?.issues) setIssues(json.details.issues);
        return false;
      }
      toast.success(successMessage);
      await Promise.all([reload(), loadTimeline(), loadIssues()]);
      router.refresh();
      return true;
    } catch {
      toast.error("Gagal terhubung ke server");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const adminUrl = (action: string) => `/api/v1/admin/requests/${requestId}/${action}`;

  const uploadDocument = async () => {
    if (!uploadForm.file) {
      toast.error("Pilih berkas yang akan diunggah");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", uploadForm.file);
      form.set("documentType", uploadForm.documentType);
      form.set("title", uploadForm.title.trim() || uploadForm.file.name.replace(/\.[^.]+$/, ""));
      form.set("note", uploadForm.note);
      const res = await fetch(`/api/v1/requests/${requestId}/documents`, { method: "POST", body: form });
      if (!res.ok) {
        toast.error("Gagal mengunggah dokumen", await extractApiError(res));
        return;
      }
      toast.success("Dokumen berhasil diunggah");
      setDialog({ kind: "none" });
      setUploadForm({ documentType: "PROPOSAL", title: "", note: "", file: null });
      await reload();
    } catch {
      toast.error("Gagal terhubung ke server");
    } finally {
      setBusy(false);
    }
  };

  const submitComment = async () => {
    if (comment.trim().length < 2) {
      toast.error("Komentar minimal 2 karakter");
      return;
    }
    const okComment = await act(
      `/api/v1/requests/${requestId}/comments`,
      { body: comment, isInternal },
      "Komentar berhasil ditambahkan",
    );
    if (okComment) {
      setComment("");
      setIsInternal(false);
    }
  };

  const allowedTransitions = useMemo(
    () => ALL_STATUSES.filter((s) => canTransition(status, s)),
    [status],
  );

  const tabItems = [
    { key: "ringkasan", label: "Ringkasan", icon: <ClipboardList className="size-4" /> },
    { key: "ruangan", label: "Ruangan", icon: <Building2 className="size-4" />, count: data.bookings.length },
    { key: "anggaran", label: "Anggaran", icon: <Coins className="size-4" /> },
    { key: "kebutuhan", label: "Kebutuhan", icon: <ListChecks className="size-4" />, count: data.requirements.length },
    { key: "dokumen", label: "Dokumen", icon: <FileText className="size-4" />, count: data.documents.length },
    { key: "panitia", label: "Panitia", icon: <Users className="size-4" /> },
    { key: "tugas", label: "Penugasan", icon: <CheckCircle2 className="size-4" />, count: data.tasks.length },
    { key: "timeline", label: "Timeline", icon: <History className="size-4" /> },
    { key: "komentar", label: "Komentar", icon: <MessageSquare className="size-4" />, count: data.comments.length },
  ];

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <RequestStatusBadge status={request.status} />
                <RequestTypeBadge type={request.requestType} />
                {request.registrationNumber ? (
                  <Badge tone="slate">{request.registrationNumber}</Badge>
                ) : (
                  <Badge tone="amber">Draft — belum bernomor</Badge>
                )}
                {request.exceptionReason ? <Badge tone="violet">Pengecualian tercatat</Badge> : null}
              </div>
              <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
                {data.activity?.name ?? "Peminjaman Ruangan"}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Diajukan oleh <strong>{request.proposerName ?? data.proposer?.fullName ?? "-"}</strong>
                {request.programStudi ? ` · ${request.programStudi}` : ""} ·{" "}
                {formatTanggalWaktu(request.createdAt)} WIB
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void reload()} loading={loading}>
                <RefreshCw className="size-4" />
                Muat ulang
              </Button>
              {["DRAFT", "REVISION_REQUIRED"].includes(status) ? (
                <Link href={`/requests/${requestId}/edit`}>
                  <Button size="sm">
                    <FileEdit className="size-4" />
                    {status === "REVISION_REQUIRED" ? "Perbaiki Pengajuan" : "Lanjutkan Draft"}
                  </Button>
                </Link>
              ) : null}
              {["DRAFT", "REVISION_REQUIRED"].includes(status) ? (
                <Button
                  size="sm"
                  variant="success"
                  loading={busy}
                  onClick={() => void act(`/api/v1/requests/${requestId}/submit`, {}, "Pengajuan berhasil dikirim")}
                >
                  <Send className="size-4" />
                  Kirim Pengajuan
                </Button>
              ) : null}
              {canAdmin ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: "revision" })}>
                    <FileEdit className="size-4" />
                    Minta Revisi
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void act(adminUrl("verify"), {}, "Pengajuan terverifikasi")}
                    disabled={!canTransition(status, "VERIFIED") || busy}
                  >
                    <ShieldCheck className="size-4" />
                    Verifikasi
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => void act(adminUrl("approve"), { notes }, "Pengajuan disetujui")}
                    disabled={!canTransition(status, "APPROVED") || busy}
                  >
                    <CheckCircle2 className="size-4" />
                    Setujui
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDialog({ kind: "reject" })}>
                    <XCircle className="size-4" />
                    Tolak
                  </Button>
                </>
              ) : null}
              {["DRAFT", "SUBMITTED", "ADMIN_REVIEW", "REVISION_REQUIRED", "VERIFIED", "WAITING_BUDGET", "WAITING_ROOM"].includes(status) ? (
                <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "cancel" })}>
                  <Ban className="size-4" />
                  Batalkan
                </Button>
              ) : null}
            </div>
          </div>

          {request.revisionNote ? (
            <Alert tone="amber" title="Catatan revisi dari admin" icon={<FileEdit className="size-4" />}>
              {request.revisionNote}
            </Alert>
          ) : null}
          {request.rejectReason ? (
            <Alert tone="red" title="Alasan penolakan" icon={<XCircle className="size-4" />}>
              {request.rejectReason}
            </Alert>
          ) : null}
          {request.exceptionReason ? (
            <Alert tone="violet" title="Pengecualian aturan tercatat" icon={<Info className="size-4" />}>
              {request.exceptionReason}
              {request.exceptionApprovedAt
                ? ` · disetujui admin pada ${formatTanggalWaktu(request.exceptionApprovedAt)}`
                : " · diajukan oleh pengusul, menunggu persetujuan admin"}
            </Alert>
          ) : null}

          {issues.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle className="size-4" />
                Hasil pemeriksaan aturan bisnis ({issues.length} temuan)
              </p>
              <ul className="mt-2 space-y-1">
                {issues.map((issue, i) => (
                  <li key={`${issue.code}-${i}`} className="flex items-start gap-2 text-xs text-amber-900">
                    <Badge tone={issue.severity === "ERROR" ? "red" : "amber"}>{issue.severity}</Badge>
                    <span>
                      <strong>{issue.code}</strong>: {issue.message}
                    </span>
                  </li>
                ))}
              </ul>
              {canAdmin ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: "exception" })}>
                    Berikan pengecualian
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {canAdmin && allowedTransitions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Ubah status lanjutan</span>
              {allowedTransitions.map((target) => (
                <Button key={target} size="sm" variant="outline" onClick={() => setDialog({ kind: "status", target })}>
                  {STATUS_META[target].label}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "task" })}>
                <ClipboardList className="size-4" />
                Buat penugasan
              </Button>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Tabs items={tabItems} active={tab} onChange={setTab} />

      {loading ? <Skeleton className="h-40 w-full" /> : null}

      {tab === "ringkasan" ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Informasi Kegiatan" description={ACTIVITY_TYPE_LABELS[data.activity?.activityType] ?? "Peminjaman ruangan"} />
            <CardBody>
              <DetailGrid cols={2}>
                <KeyValue label="Nama kegiatan" value={data.activity?.name ?? "-"} />
                <KeyValue label="Jenis kegiatan" value={ACTIVITY_TYPE_LABELS[data.activity?.activityType] ?? "-"} />
                <KeyValue label="Penyelenggara" value={data.activity?.organizer ?? "-"} />
                <KeyValue label="Jumlah peserta" value={formatAngka(data.activity?.participantCount ?? 0)} />
                <KeyValue label="Sasaran peserta" value={data.activity?.targetParticipants ?? "-"} />
                <KeyValue
                  label="Tanggal kegiatan"
                  value={
                    data.activity?.startDate
                      ? `${formatTanggalPanjang(data.activity.startDate)}${
                          data.activity.endDate && data.activity.endDate !== data.activity.startDate
                            ? ` s.d. ${formatTanggal(data.activity.endDate)}`
                            : ""
                        }`
                      : "-"
                  }
                />
                <KeyValue
                  label="Waktu"
                  value={data.activity?.startTime ? `${formatJam(data.activity.startTime)}–${formatJam(data.activity.endTime)} WIB` : "-"}
                />
                <KeyValue label="Tanggal persiapan" value={data.activity?.prepDate ? formatTanggal(data.activity.prepDate) : "-"} />
                <KeyValue
                  label="Narasumber"
                  value={
                    data.activity?.speakerName
                      ? `${data.activity.speakerName}${data.activity.speakerInstitution ? ` (${data.activity.speakerInstitution})` : ""}`
                      : "-"
                  }
                />
                <KeyValue
                  label="Status narasumber"
                  value={SPEAKER_STATUSES.find((s) => s.code === data.activity?.speakerStatus)?.label ?? "-"}
                />
                <KeyValue label="PIC pelaporan" value={data.activity?.picName ?? "-"} />
                <KeyValue label="Kontak PIC" value={data.activity?.picPhone ?? "-"} />
              </DetailGrid>

              {data.activity?.description ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Deskripsi</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">{data.activity.description}</p>
                </div>
              ) : null}
              {data.activity?.objectives ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tujuan kegiatan</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">{data.activity.objectives}</p>
                </div>
              ) : null}
              {data.activity?.scheduleNotes ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Keterangan jadwal</p>
                  <p className="mt-1 text-sm text-slate-700">{data.activity.scheduleNotes}</p>
                </div>
              ) : null}
            </CardBody>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Identitas Pengusul" />
              <CardBody>
                <DetailGrid cols={1}>
                  <KeyValue label="Nama pengusul" value={request.proposerName ?? "-"} />
                  <KeyValue label="NIP / NIM" value={request.proposerNipNim ?? "-"} />
                  <KeyValue label="Email" value={request.proposerEmail ?? "-"} />
                  <KeyValue label="Telepon" value={request.proposerPhone ?? "-"} />
                  <KeyValue label="Program studi" value={request.programStudi ?? "-"} />
                  <KeyValue label="Unit / organisasi" value={request.unitOrganization ?? "-"} />
                  <KeyValue label="Penanggung jawab" value={request.responsibleName ?? "-"} />
                  <KeyValue label="Kontak PJ" value={request.responsibleContact ?? "-"} />
                </DetailGrid>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Status Proses" />
              <CardBody className="space-y-2 text-sm">
                <Row label="Dibuat" value={formatTanggalWaktu(request.createdAt)} />
                <Row label="Dikirim" value={request.submittedAt ? formatTanggalWaktu(request.submittedAt) : "-"} />
                <Row label="Diverifikasi" value={request.verifiedAt ? formatTanggalWaktu(request.verifiedAt) : "-"} />
                <Row label="Disetujui" value={request.approvedAt ? formatTanggalWaktu(request.approvedAt) : "-"} />
                <Row label="Ditolak" value={request.rejectedAt ? formatTanggalWaktu(request.rejectedAt) : "-"} />
                <Row label="Dibatalkan" value={request.cancelledAt ? formatTanggalWaktu(request.cancelledAt) : "-"} />
                <Row label="Selesai" value={request.completedAt ? formatTanggalWaktu(request.completedAt) : "-"} />
                <Row label="Ditutup" value={request.closedAt ? formatTanggalWaktu(request.closedAt) : "-"} />
                <Row label="Jumlah revisi" value={formatAngka(request.revisionCount ?? 0)} />
                {request.cancelReason ? <Row label="Alasan batal" value={request.cancelReason} /> : null}
                {request.adminNote ? <Row label="Catatan admin" value={request.adminNote} /> : null}
              </CardBody>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "ruangan" ? (
        <Card>
          <CardHeader
            title="Peminjaman Ruangan"
            description="Slot yang menunggu verifikasi menahan ruangan sementara. Penolakan atau pembatalan melepaskan slot secara aman."
            action={
              <Link href="/calendar">
                <Button variant="secondary" size="sm">
                  <CalendarClock className="size-4" />
                  Kalender
                </Button>
              </Link>
            }
          />
          <CardBody className="p-0">
            {data.bookings.length === 0 ? (
              <EmptyState
                icon={<Building2 className="size-6" />}
                title="Tidak ada peminjaman ruangan"
                description={
                  REQUEST_TYPES.find((t) => t.code === request.requestType)?.code === "EVENT_ONLY"
                    ? "Pengajuan ini berjenis kegiatan saja sehingga tidak memerlukan ruangan fakultas."
                    : "Belum ada ruangan yang diajukan."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                      <th className="px-4 py-2.5">Ruangan</th>
                      <th className="px-4 py-2.5">Tanggal</th>
                      <th className="px-4 py-2.5">Waktu</th>
                      <th className="px-4 py-2.5">Peserta / Kapasitas</th>
                      <th className="px-4 py-2.5">Tujuan & fasilitas</th>
                      <th className="px-4 py-2.5">Status</th>
                      {canFacility ? <th className="px-4 py-2.5">Tindakan</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {data.bookings.map(({ booking, room, building }) => (
                      <tr key={booking.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3">
                          <Link href={`/rooms/${room.id}`} className="font-semibold text-brand-700 hover:underline">
                            {room.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {building.name} · Lt. {room.floor} · {ROOM_TYPES.find((t) => t.code === room.roomType)?.label ?? room.roomType}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">{formatTanggal(booking.bookingDate)}</td>
                        <td className="px-4 py-3 text-xs">
                          {formatJam(booking.startTime)}–{formatJam(booking.endTime)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className={booking.participantCount > room.capacity ? "font-bold text-rose-600" : ""}>
                            {formatAngka(booking.participantCount)}
                          </span>{" "}
                          / {formatAngka(room.capacity)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="max-w-[16rem] truncate">{booking.purpose ?? "-"}</p>
                          {booking.facilitiesNeeded?.length ? (
                            <p className="mt-0.5 text-slate-500">{booking.facilitiesNeeded.join(", ")}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <BookingStatusBadge status={booking.status} />
                          {booking.rejectionReason ? (
                            <p className="mt-1 max-w-[12rem] text-[11px] text-rose-600">{booking.rejectionReason}</p>
                          ) : null}
                        </td>
                        {canFacility ? (
                          <td className="px-4 py-3">
                            {booking.status === "PENDING" ? (
                              <div className="flex gap-1.5">
                                <Button
                                  size="sm"
                                  variant="success"
                                  disabled={busy}
                                  onClick={() => void act(adminUrl("booking"), { bookingId: booking.id, approved: true, notes: "Disetujui admin sarana" }, "Pemesanan ruangan disetujui")}
                                >
                                  Setujui
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={busy}
                                  onClick={() => void act(adminUrl("booking"), { bookingId: booking.id, approved: false, notes: "Ditolak admin sarana" }, "Pemesanan ruangan ditolak")}
                                >
                                  Tolak
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "anggaran" ? (
        <Card>
          <CardHeader
            title="Anggaran Kegiatan"
            description="Estimasi dan pengajuan diisi pengusul; persetujuan serta realisasi dicatat administrator."
            action={canAdmin ? <Button size="sm" variant="secondary" onClick={() => { setBudgetForm({ approvedAmount: Number(data.budget?.approvedAmount ?? 0), fundStatus: data.budget?.fundStatus ?? "AVAILABLE" }); setDialog({ kind: "budget" }); }}><Coins className="size-4" />Kelola anggaran</Button> : undefined}
          />
          <CardBody>
            {!data.budget ? (
              <EmptyState icon={<Coins className="size-6" />} title="Belum ada data anggaran" description="Data anggaran diisi pada langkah 6 formulir pengajuan." />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <MoneyCard label="Estimasi anggaran" value={Number(data.budget.estimatedAmount)} tone="slate" />
                  <MoneyCard label="Diajukan" value={Number(data.budget.requestedAmount)} tone="blue" />
                  <MoneyCard label="Disetujui" value={Number(data.budget.approvedAmount)} tone="green" />
                  <MoneyCard label="Realisasi" value={Number(data.budget.realizedAmount)} tone="violet" />
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <KeyValue label="Sumber pendanaan" value={data.budget.fundingSource ?? "-"} />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Status dana</p>
                    <div className="mt-1">
                      <FundStatusBadge status={data.budget.fundStatus} />
                    </div>
                  </div>
                </div>
                {data.budget.notes ? (
                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Keterangan anggaran</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{data.budget.notes}</p>
                  </div>
                ) : null}
                <Alert tone="slate" className="mt-5" icon={<Info className="size-4" />}>
                  Sistem mencatat pengajuan, persetujuan, dan realisasi anggaran. SIPAK tidak melakukan pencairan dana
                  atau transaksi keuangan — proses tersebut tetap berjalan pada sistem keuangan resmi fakultas.
                </Alert>
              </>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "kebutuhan" ? (
        <Card>
          <CardHeader title="Kebutuhan Kegiatan" description="Konsumsi, transportasi, narasumber, peralatan, laboratorium, dan kebutuhan lain." />
          <CardBody className="p-0">
            {data.requirements.length === 0 ? (
              <EmptyState icon={<ListChecks className="size-6" />} title="Belum ada kebutuhan tercatat" description="Kebutuhan dapat ditambahkan pada langkah 7 formulir pengajuan." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.requirements.map((r: any) => (
                  <li key={r.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800">
                          {r.requirementType.replace(/_/g, " ")} · {formatAngka(r.quantity)} {r.unit ?? ""}
                        </p>
                        {r.details ? (
                          <p className="mt-1 text-xs text-slate-600">
                            {Object.entries(r.details as Record<string, unknown>)
                              .filter(([, v]) => v)
                              .map(([k, v]) => `${k}: ${String(v)}`)
                              .join(" · ")}
                          </p>
                        ) : null}
                        {r.notes ? <p className="mt-1 text-xs italic text-slate-500">{r.notes}</p> : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <RequirementStatusBadge status={r.status} />
                        {canAdmin ? (
                          <Select
                            className="h-8 w-36 text-xs"
                            value={r.status}
                            onChange={(e) =>
                              void fetch(`/api/v1/requirements`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ id: r.id, status: e.target.value }),
                              }).then(async (res) => {
                                if (res.ok) {
                                  toast.success("Status kebutuhan diperbarui");
                                  await reload();
                                } else {
                                  toast.error("Gagal memperbarui", await extractApiError(res));
                                }
                              })
                            }
                          >
                            <option value="PENDING">Menunggu</option>
                            <option value="READY">Siap</option>
                            <option value="FULFILLED">Terpenuhi</option>
                            <option value="REJECTED">Ditolak</option>
                          </Select>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "dokumen" ? (
        <Card>
          <CardHeader
            title="Dokumen Kegiatan"
            description="Penyimpanan privat dengan versioning. Berkas versi lama tetap tersimpan."
            action={
              <Button size="sm" onClick={() => setDialog({ kind: "upload" })}>
                <Upload className="size-4" />
                Unggah dokumen
              </Button>
            }
          />
          <CardBody className="p-0">
            {data.documents.length === 0 ? (
              <EmptyState icon={<FileText className="size-6" />} title="Belum ada dokumen" description="Unggah proposal, TOR, rundown, surat pendukung, atau laporan kegiatan." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.documents.map((d: any) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {d.title} <span className="text-xs font-normal text-slate-500">v{d.version}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {DOCUMENT_TYPES.find((t) => t.code === d.documentType)?.label ?? d.documentType} · {d.fileName} ·{" "}
                        {(d.sizeBytes / 1024).toFixed(1)} KB · {formatTanggalWaktu(d.createdAt)}
                      </p>
                      {d.note ? <p className="mt-0.5 text-xs italic text-slate-500">{d.note}</p> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {d.isCurrent ? <Badge tone="green">Versi aktif</Badge> : <Badge tone="slate">Arsip</Badge>}
                      <a href={`/api/v1/documents/${d.id}/download`} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="secondary">
                          <Download className="size-4" />
                          Unduh
                        </Button>
                      </a>
                      {canAdmin ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void fetch(`/api/v1/documents?id=${d.id}`, { method: "DELETE" }).then(async (res) => {
                              if (res.ok) {
                                toast.success("Dokumen dinonaktifkan");
                                await reload();
                              } else toast.error("Gagal", await extractApiError(res));
                            })
                          }
                          aria-label="Nonaktifkan dokumen"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "panitia" ? (
        <Card>
          <CardHeader title="Panitia Kegiatan" description="Penetapan panitia oleh admin atau pengusul." />
          <CardBody>
            {data.committees.length === 0 ? (
              <EmptyState icon={<Users className="size-6" />} title="Belum ada panitia ditetapkan" description="Kegiatan akhir pekan memerlukan penugasan panitia." />
            ) : (
              <div className="space-y-4">
                {data.committees.map((c: any) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-800">{c.name}</p>
                        {c.description ? <p className="mt-0.5 text-xs text-slate-500">{c.description}</p> : null}
                      </div>
                      <Badge tone="blue">{c.members.length} anggota</Badge>
                    </div>
                    {c.members.length > 0 ? (
                      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                        {c.members.map((m: any) => (
                          <li key={m.id} className="rounded-md bg-slate-50 px-3 py-2 text-xs">
                            <p className="font-semibold text-slate-800">{m.name}</p>
                            <p className="text-slate-500">
                              {m.position ?? "Anggota"}
                              {m.nipNim ? ` · ${m.nipNim}` : ""}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "tugas" ? (
        <Card>
          <CardHeader
            title="Penugasan Internal"
            description="Tugas administrasi yang ditetapkan admin beserta PIC dan tenggat."
            action={canAdmin ? <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: "task" })}>Tambah tugas</Button> : undefined}
          />
          <CardBody className="p-0">
            {data.tasks.length === 0 ? (
              <EmptyState icon={<CheckCircle2 className="size-6" />} title="Belum ada penugasan" description="Admin dapat membuat tugas seperti memeriksa TOR, mengelola surat undangan, atau menyiapkan daftar hadir." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.tasks.map((t: any) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {TASK_TYPE_LABELS[t.taskType] ?? t.taskType} · tenggat {t.dueDate ? formatTanggalWaktu(t.dueDate) : "-"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <TaskPriorityBadge priority={t.priority} />
                      <TaskStatusBadge status={t.status} />
                      {canAdmin && t.status !== "COMPLETED" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void fetch(`/api/v1/tasks/${t.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ status: t.status === "PENDING" ? "IN_PROGRESS" : "COMPLETED", notes: "Diperbarui dari halaman detail pengajuan" }),
                            }).then(async (res) => {
                              if (res.ok) {
                                toast.success("Status tugas diperbarui");
                                await reload();
                              } else toast.error("Gagal memperbarui tugas", await extractApiError(res));
                            })
                          }
                        >
                          <Play className="size-3.5" />
                          {t.status === "PENDING" ? "Mulai" : "Selesaikan"}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "timeline" ? (
        <Card>
          <CardHeader title="Timeline Proses Pengajuan" description="Riwayat setiap tindakan beserta admin, waktu, catatan, dan perubahan status." />
          <CardBody>
            <TimelineView approvals={data.approvals} events={timeline} />
          </CardBody>
        </Card>
      ) : null}

      {tab === "komentar" ? (
        <Card>
          <CardHeader title="Komentar dan Catatan" description="Komunikasi antara pengusul dan administrator." />
          <CardBody className="space-y-4">
            {data.comments.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada komentar.</p>
            ) : (
              <ul className="space-y-3">
                {data.comments.map((c: any) => (
                  <li key={c.id} className={cn("rounded-lg border p-3.5", c.isInternal ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50")}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-800">
                        {c.authorName ?? "Sistem"}
                        {c.isInternal ? <Badge tone="amber" className="ml-2">Catatan internal</Badge> : null}
                      </p>
                      <span className="text-[11px] text-slate-500">{relativeTime(c.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}

            <div className="rounded-lg border border-slate-200 p-3.5">
              <Field label="Tulis komentar">
                <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Tanyakan status, sampaikan perbaikan, atau berikan catatan…" />
              </Field>
              {canAdmin ? (
                <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} className="size-4 rounded border-slate-300 text-brand-700" />
                  Tandai sebagai catatan internal (tidak terlihat oleh pengusul)
                </label>
              ) : null}
              <div className="mt-3 flex justify-end">
                <Button size="sm" onClick={() => void submitComment()} loading={busy} disabled={comment.trim().length < 2}>
                  <Send className="size-4" />
                  Kirim komentar
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {/* ------------------------------- Dialogs ------------------------------ */}

      <Dialog
        open={dialog.kind === "cancel"}
        onClose={() => setDialog({ kind: "none" })}
        title="Batalkan pengajuan"
        description="Pembatalan melepaskan seluruh slot ruangan yang ditahan dan tidak dapat dibatalkan."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                const success = await act(`/api/v1/requests/${requestId}/cancel`, { reason }, "Pengajuan dibatalkan");
                if (success) {
                  setDialog({ kind: "none" });
                  setReason("");
                }
              }}
            >
              Batalkan pengajuan
            </Button>
          </>
        }
      >
        <Field label="Alasan pembatalan" required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: jadwal narasumber berubah sehingga kegiatan ditunda" />
        </Field>
      </Dialog>

      <Dialog
        open={dialog.kind === "revision"}
        onClose={() => setDialog({ kind: "none" })}
        title="Minta revisi pengajuan"
        description="Pengusul akan menerima notifikasi dan dapat memperbaiki data."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              loading={busy}
              onClick={async () => {
                const success = await act(adminUrl("revision"), { notes }, "Permintaan revisi terkirim");
                if (success) {
                  setDialog({ kind: "none" });
                  setNotes("");
                }
              }}
            >
              Kirim permintaan revisi
            </Button>
          </>
        }
      >
        <Field label="Catatan revisi" required hint="Jelaskan bagian yang harus diperbaiki (minimal 5 karakter).">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: lengkapi TOR, rincian anggaran konsumsi, dan susunan panitia" />
        </Field>
      </Dialog>

      <Dialog
        open={dialog.kind === "reject"}
        onClose={() => setDialog({ kind: "none" })}
        title="Tolak pengajuan"
        description="Penolakan melepaskan slot ruangan dan tercatat pada audit trail."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                const success = await act(adminUrl("reject"), { notes }, "Pengajuan ditolak");
                if (success) {
                  setDialog({ kind: "none" });
                  setNotes("");
                }
              }}
            >
              Tolak pengajuan
            </Button>
          </>
        }
      >
        <Field label="Alasan penolakan" required>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: jadwal di luar jam operasional sarana" />
        </Field>
      </Dialog>

      <Dialog
        open={dialog.kind === "status"}
        onClose={() => setDialog({ kind: "none" })}
        title={`Ubah status menjadi ${dialog.kind === "status" ? STATUS_META[dialog.target].label : ""}`}
        description="Perubahan status dicatat pada timeline beserta admin, waktu, dan catatan."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              loading={busy}
              onClick={async () => {
                if (dialog.kind !== "status") return;
                const success = await act(adminUrl("status"), { status: dialog.target, notes }, "Status pengajuan diperbarui");
                if (success) {
                  setDialog({ kind: "none" });
                  setNotes("");
                }
              }}
            >
              Terapkan perubahan
            </Button>
          </>
        }
      >
        <Field label="Catatan (opsional)">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan tindakan admin" />
        </Field>
      </Dialog>

      <Dialog
        open={dialog.kind === "exception"}
        onClose={() => setDialog({ kind: "none" })}
        title="Berikan pengecualian aturan"
        description="Pengecualian wajib memiliki alasan yang tercatat pada audit trail."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              loading={busy}
              onClick={async () => {
                const success = await act(adminUrl("exception"), { notes }, "Pengecualian dicatat");
                if (success) {
                  setDialog({ kind: "none" });
                  setNotes("");
                  await loadIssues();
                }
              }}
            >
              Simpan pengecualian
            </Button>
          </>
        }
      >
        <Field label="Alasan pengecualian" required>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: kegiatan mendesak atas arahan pimpinan fakultas" />
        </Field>
      </Dialog>

      <Dialog
        open={dialog.kind === "budget"}
        onClose={() => setDialog({ kind: "none" })}
        title="Kelola anggaran"
        description="Status dana dan nominal persetujuan hanya dapat diubah administrator."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              loading={busy}
              onClick={async () => {
                const res = await fetch(`/api/v1/requests/${requestId}/budget`, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    fundingSource: data.budget?.fundingSource ?? "",
                    fundStatus: budgetForm.fundStatus,
                    estimatedAmount: Number(data.budget?.estimatedAmount ?? 0),
                    requestedAmount: Number(data.budget?.requestedAmount ?? 0),
                    approvedAmount: budgetForm.approvedAmount,
                    notes: data.budget?.notes ?? "",
                  }),
                });
                if (res.ok) {
                  toast.success("Anggaran berhasil diperbarui");
                  setDialog({ kind: "none" });
                  await reload();
                } else {
                  toast.error("Gagal memperbarui anggaran", await extractApiError(res));
                }
              }}
            >
              Simpan anggaran
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Status ketersediaan dana">
            <Select value={budgetForm.fundStatus} onChange={(e) => setBudgetForm((p) => ({ ...p, fundStatus: e.target.value }))}>
              {FUND_STATUSES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Anggaran disetujui (Rp)">
            <Input
              type="number"
              min={0}
              step={1000}
              value={budgetForm.approvedAmount}
              onChange={(e) => setBudgetForm((p) => ({ ...p, approvedAmount: Number(e.target.value) }))}
            />
            <p className="mt-1 text-xs font-semibold text-slate-500">{formatRupiah(budgetForm.approvedAmount)}</p>
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={dialog.kind === "upload"}
        onClose={() => setDialog({ kind: "none" })}
        title="Unggah dokumen"
        description="Dokumen disimpan pada penyimpanan privat. Unggahan dengan jenis dan judul sama membuat versi baru."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button loading={busy} onClick={() => void uploadDocument()}>
              <Upload className="size-4" />
              Unggah
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jenis dokumen" required>
            <Select value={uploadForm.documentType} onChange={(e) => setUploadForm((p) => ({ ...p, documentType: e.target.value }))}>
              {DOCUMENT_TYPES.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Judul dokumen">
            <Input value={uploadForm.title} onChange={(e) => setUploadForm((p) => ({ ...p, title: e.target.value }))} placeholder="Kosongkan untuk memakai nama berkas" />
          </Field>
          <Field label="Catatan" className="sm:col-span-2">
            <Input value={uploadForm.note} onChange={(e) => setUploadForm((p) => ({ ...p, note: e.target.value }))} placeholder="Contoh: revisi setelah verifikasi admin" />
          </Field>
          <Field label="Berkas" required className="sm:col-span-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-3 text-sm text-slate-600 transition hover:border-brand-400">
              <Upload className="size-4 text-brand-600" />
              <span className="min-w-0 truncate">{uploadForm.file ? uploadForm.file.name : "Klik untuk memilih berkas"}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => setUploadForm((p) => ({ ...p, file: e.target.files?.[0] ?? null }))}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip,.txt"
              />
            </label>
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={dialog.kind === "task"}
        onClose={() => setDialog({ kind: "none" })}
        title="Buat penugasan internal"
        description="Tugas dapat ditujukan kepada petugas administrasi tertentu."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog({ kind: "none" })}>Tutup</Button>
            <Button
              loading={busy}
              onClick={async () => {
                const res = await fetch("/api/v1/tasks", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    requestId,
                    title: taskForm.title,
                    taskType: taskForm.taskType,
                    dueDate: taskForm.dueDate ? new Date(`${taskForm.dueDate}T15:00:00+07:00`).toISOString() : null,
                    notes: taskForm.notes,
                  }),
                });
                if (res.ok) {
                  toast.success("Penugasan berhasil dibuat");
                  setDialog({ kind: "none" });
                  await reload();
                } else {
                  toast.error("Gagal membuat penugasan", await extractApiError(res));
                }
              }}
            >
              Simpan tugas
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nama tugas" required className="sm:col-span-2">
            <Input value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} placeholder="Contoh: Menyiapkan daftar hadir peserta" />
          </Field>
          <Field label="Jenis tugas">
            <Select value={taskForm.taskType} onChange={(e) => setTaskForm((p) => ({ ...p, taskType: e.target.value }))}>
              {Object.entries(TASK_TYPE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tenggat">
            <Input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm((p) => ({ ...p, dueDate: e.target.value }))} />
          </Field>
          <Field label="Catatan" className="sm:col-span-2">
            <Textarea value={taskForm.notes} onChange={(e) => setTaskForm((p) => ({ ...p, notes: e.target.value }))} />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-1.5 last:border-0">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className="text-right text-xs font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function MoneyCard({ label, value, tone }: { label: string; value: number; tone: "slate" | "blue" | "green" | "violet" }) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3.5",
        tone === "slate" && "border-slate-200 bg-slate-50",
        tone === "blue" && "border-brand-200 bg-brand-50",
        tone === "green" && "border-emerald-200 bg-emerald-50",
        tone === "violet" && "border-violet-200 bg-violet-50",
      )}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{formatRupiah(value)}</p>
    </div>
  );
}

function TimelineView({ approvals, events }: { approvals: any[]; events: any[] }) {
  const merged = useMemo(() => {
    const map = new Map<string, any>();
    for (const a of approvals) {
      map.set(`a-${a.id}`, {
        id: `a-${a.id}`,
        at: a.createdAt,
        title: humanAction(a.action),
        actor: a.actorName ?? "Sistem",
        description: a.notes,
        before: a.statusBefore,
        after: a.statusAfter,
        stage: a.stage,
        kind: "approval",
      });
    }
    for (const e of events) {
      if (e.kind === "log" && !map.has(`l-${e.id}`)) {
        map.set(`l-${e.id}`, {
          id: `l-${e.id}`,
          at: e.at,
          title: humanAction(e.action),
          actor: e.actor,
          description: e.description,
          before: null,
          after: null,
          stage: e.stage,
          kind: "log",
        });
      }
    }
    return [...map.values()].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  }, [approvals, events]);

  if (merged.length === 0) {
    return <EmptyState icon={<History className="size-6" />} title="Belum ada riwayat proses" description="Riwayat akan terbentuk setelah pengajuan dikirim." />;
  }

  return (
    <ol className="relative ml-3 space-y-5 border-l border-slate-200 pl-6">
      {merged.map((item) => (
        <li key={item.id} className="relative">
          <span
            className={cn(
              "absolute -left-[31px] flex size-5 items-center justify-center rounded-full ring-4 ring-white",
              item.kind === "approval" ? "bg-brand-600" : "bg-slate-300",
            )}
          />
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-slate-800">{item.title}</p>
            <Badge tone="slate">{item.stage}</Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {item.actor} · {formatTanggalWaktu(item.at)} WIB
          </p>
          {item.before && item.after ? (
            <p className="mt-1 text-xs text-slate-600">
              Status: <span className="font-semibold">{STATUS_META[item.before as RequestStatus]?.label ?? item.before}</span>
              {" → "}
              <span className="font-semibold">{STATUS_META[item.after as RequestStatus]?.label ?? item.after}</span>
            </p>
          ) : null}
          {item.description ? <p className="mt-1 text-xs italic text-slate-600">{item.description}</p> : null}
        </li>
      ))}
    </ol>
  );
}

function humanAction(action: string): string {
  const map: Record<string, string> = {
    SUBMIT: "Pengajuan dikirim",
    VERIFY: "Verifikasi admin",
    REVISION: "Permintaan revisi",
    APPROVE: "Persetujuan pengajuan",
    REJECT: "Penolakan pengajuan",
    CANCEL: "Pembatalan pengajuan",
    CLOSE: "Pengajuan ditutup",
    START: "Kegiatan dimulai",
    COMPLETE: "Kegiatan selesai",
    REQUEST_REPORT: "Menunggu laporan kegiatan",
    STATUS: "Perubahan status",
    APPROVE_BOOKING: "Persetujuan pemesanan ruangan",
    "request.create_draft": "Draft dibuat",
    "request.update": "Data pengajuan diperbarui",
    "document.upload": "Dokumen diunggah",
    "budget.update": "Anggaran diperbarui",
    "request.comment": "Komentar ditambahkan",
  };
  return map[action] ?? action.replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
