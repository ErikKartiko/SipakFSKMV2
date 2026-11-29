"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClipboardList, Download, FileText, Filter, PlusCircle, RefreshCw, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, EmptyState, PageHeader, Select, Skeleton } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { RequestStatusBadge, RequestTypeBadge } from "@/components/ui/status-badge";
import { ACTIVITY_TYPE_LABELS, REQUEST_TYPES } from "@/lib/constants";
import { ALL_STATUSES, STATUS_META } from "@/lib/workflows/status";
import { formatJam, formatTanggal, formatTanggalWaktu, relativeTime } from "@/lib/utils";
import { extractApiError, useToast } from "@/components/ui/toast";

type Row = Record<string, any> & {
  id: string;
  registrationNumber: string | null;
  activityName: string;
  status: string;
  requestType: string;
  proposerName: string;
  startDate: string | null;
  startTime: string | null;
  endTime: string | null;
  participantCount: number;
  bookingCount: number;
  departmentName: string | null;
  createdAt: string;
  submittedAt: string | null;
  revisionNote: string | null;
};

export default function MyRequestsPage() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>(searchParams.get("status") ?? "");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("newest");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ scope: "own", pageSize: "100", sort });
      if (status) params.set("status", status);
      if (type) params.set("requestType", type);
      const res = await fetch(`/api/v1/requests?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await extractApiError(res));
      const json = (await res.json()) as { data: { items: Row[] } };
      setRows(json.data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [status, type, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<Row>[] = [
    {
      key: "registrationNumber",
      header: "No. Registrasi",
      sortable: true,
      render: (r) => (
        <Link href={`/requests/${r.id}`} className="font-semibold text-brand-700 hover:underline">
          {r.registrationNumber ?? <span className="text-slate-400">Draft</span>}
        </Link>
      ),
    },
    {
      key: "activityName",
      header: "Nama Kegiatan",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.activityName}</p>
          <p className="truncate text-xs text-slate-500">
            {ACTIVITY_TYPE_LABELS[r.activityType ?? ""] ?? "Peminjaman Ruangan"} · {r.proposerName}
          </p>
        </div>
      ),
    },
    { key: "requestType", header: "Jenis", render: (r) => <RequestTypeBadge type={r.requestType} />, hideOnMobile: true },
    {
      key: "startDate",
      header: "Jadwal",
      sortable: true,
      value: (r) => r.startDate ?? "",
      render: (r) =>
        r.startDate ? (
          <span className="text-xs">
            <span className="block font-semibold text-slate-700">{formatTanggal(r.startDate)}</span>
            <span className="text-slate-500">
              {formatJam(r.startTime)}–{formatJam(r.endTime)}
            </span>
          </span>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        ),
    },
    {
      key: "participantCount",
      header: "Peserta",
      sortable: true,
      align: "right",
      render: (r) => <span className="text-xs">{r.participantCount ?? 0}</span>,
      hideOnMobile: true,
    },
    {
      key: "bookingCount",
      header: "Ruangan",
      align: "center",
      render: (r) => (r.bookingCount > 0 ? <Badge tone="blue">{r.bookingCount}</Badge> : <span className="text-xs text-slate-400">-</span>),
      hideOnMobile: true,
    },
    { key: "status", header: "Status", sortable: true, render: (r) => <RequestStatusBadge status={r.status} /> },
    {
      key: "createdAt",
      header: "Dibuat",
      sortable: true,
      value: (r) => r.createdAt,
      render: (r) => <span className="text-xs text-slate-500">{relativeTime(r.createdAt)}</span>,
      hideOnMobile: true,
    },
  ];

  const revisionItems = rows.filter((r) => r.status === "REVISION_REQUIRED" && r.revisionNote);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengajuan Saya"
        description="Seluruh pengajuan kegiatan dan peminjaman ruangan yang Anda buat beserta status prosesnya."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Muat Ulang
            </Button>
            <Link href="/requests/new">
              <Button>
                <PlusCircle className="size-4" />
                Buat Pengajuan Baru
              </Button>
            </Link>
          </>
        }
      />

      {revisionItems.length > 0 ? (
        <Alert tone="amber" title={`${revisionItems.length} pengajuan memerlukan perbaikan`}>
          <ul className="mt-1 space-y-1 text-xs">
            {revisionItems.slice(0, 3).map((r) => (
              <li key={r.id}>
                <Link href={`/requests/${r.id}`} className="font-semibold underline">
                  {r.registrationNumber}
                </Link>{" "}
                — {r.revisionNote}
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="red" title="Gagal memuat data" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      <Card>
        <CardBody className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Filter status</label>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-56">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis pengajuan</label>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Semua jenis</option>
              {REQUEST_TYPES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-44">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Urutkan</label>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
              <option value="activity_date">Tanggal kegiatan</option>
            </Select>
          </div>
          {(status || type) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStatus("");
                setType("");
              }}
            >
              <Filter className="size-4" />
              Reset filter
            </Button>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            <Link href="/documents">
              <Button variant="secondary" size="sm">
                <FileText className="size-4" />
                Dokumen Saya
              </Button>
            </Link>
            <Link href="/calendar">
              <Button variant="secondary" size="sm">
                <Download className="size-4 rotate-180" />
                Kalender Ruangan
              </Button>
            </Link>
          </div>
        </CardBody>
      </Card>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          searchPlaceholder="Cari nomor registrasi atau nama kegiatan…"
          searchKeys={["registrationNumber", "activityName", "proposerName"]}
          pageSize={10}
          emptyTitle="Belum ada pengajuan"
          emptyDescription="Mulai dengan membuat pengajuan kegiatan atau peminjaman ruangan."
          emptyAction={
            <Link href="/requests/new">
              <Button size="sm">
                <PlusCircle className="size-4" />
                Buat Pengajuan Baru
              </Button>
            </Link>
          }
        />
      )}

      <p className="text-xs text-slate-500">
        Menampilkan {rows.length} pengajuan · Terakhir dimuat {formatTanggalWaktu(new Date())} WIB
      </p>
    </div>
  );
}
