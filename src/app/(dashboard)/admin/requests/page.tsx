"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, FileSpreadsheet, FileText, RefreshCw, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, Input, PageHeader, Select, Skeleton } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { RequestStatusBadge, RequestTypeBadge } from "@/components/ui/status-badge";
import { ACTIVITY_TYPE_LABELS, REQUEST_TYPES } from "@/lib/constants";
import { ALL_STATUSES, STATUS_META } from "@/lib/workflows/status";
import { formatJam, formatTanggal, formatTanggalWaktu, relativeTime } from "@/lib/utils";
import { extractApiError } from "@/components/ui/toast";

type Row = Record<string, any>;

export default function AdminRequestsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("newest");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ pageSize: "200", sort });
      if (q) params.set("q", q);
      if (status) params.set("status", status);
      if (type) params.set("requestType", type);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/v1/admin/requests?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await extractApiError(res));
      const json = (await res.json()) as { data: { items: Row[] } };
      setRows(json.data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [q, status, type, from, to, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<Row>[] = [
    {
      key: "registrationNumber",
      header: "No. Registrasi",
      sortable: true,
      render: (r) => (
        <Link href={`/admin/requests/${r.id}`} className="font-semibold text-brand-700 hover:underline">
          {r.registrationNumber ?? <span className="text-slate-400">Draft</span>}
        </Link>
      ),
    },
    {
      key: "activityName",
      header: "Kegiatan",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.activityName}</p>
          <p className="truncate text-xs text-slate-500">
            {ACTIVITY_TYPE_LABELS[r.activityType ?? ""] ?? "Peminjaman ruangan"} · {r.proposerName}
            {r.departmentName ? ` · ${r.departmentName}` : ""}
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
      key: "bookingCount",
      header: "Ruangan",
      align: "center",
      render: (r) => (r.bookingCount > 0 ? <Badge tone="blue">{r.bookingCount}</Badge> : <span className="text-xs text-slate-400">-</span>),
      hideOnMobile: true,
    },
    { key: "status", header: "Status", sortable: true, render: (r) => <RequestStatusBadge status={r.status} /> },
    {
      key: "submittedAt",
      header: "Dikirim",
      sortable: true,
      value: (r) => r.submittedAt ?? "",
      render: (r) => <span className="text-xs text-slate-500">{r.submittedAt ? relativeTime(r.submittedAt) : "-"}</span>,
      hideOnMobile: true,
    },
    {
      key: "updatedAt",
      header: "Diperbarui",
      sortable: true,
      value: (r) => r.updatedAt,
      render: (r) => <span className="text-xs text-slate-500">{relativeTime(r.updatedAt)}</span>,
      hideOnMobile: true,
    },
  ];

  const counts = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <PageHeader
        title="Semua Pengajuan"
        description="Verifikasi, revisi, persetujuan, dan penolakan seluruh pengajuan kegiatan serta peminjaman ruangan fakultas."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Semua Pengajuan</span></span>}
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Muat ulang
            </Button>
            <a href={`/api/v1/reports/export?type=activities&format=xlsx${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`}>
              <Button variant="secondary">
                <FileSpreadsheet className="size-4" />
                Ekspor Excel
              </Button>
            </a>
            <a href={`/api/v1/reports/export?type=activities&format=pdf${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`}>
              <Button variant="secondary">
                <FileText className="size-4" />
                Ekspor PDF
              </Button>
            </a>
          </>
        }
      />

      <Card>
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Pencarian</label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nomor registrasi, kegiatan, atau pengusul" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Status</label>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis</label>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Semua jenis</option>
              {REQUEST_TYPES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.short}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Dari tanggal</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Sampai tanggal</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-wrap gap-2">
        {["SUBMITTED", "REVISION_REQUIRED", "WAITING_BUDGET", "WAITING_ROOM", "APPROVED", "COMPLETED", "REJECTED"].map((s) => (
          <button key={s} type="button" onClick={() => setStatus(status === s ? "" : s)} className="transition hover:opacity-80">
            <Badge tone={STATUS_META[s as keyof typeof STATUS_META]?.tone ?? "slate"}>
              {STATUS_META[s as keyof typeof STATUS_META]?.label ?? s}: {counts[s] ?? 0}
            </Badge>
          </button>
        ))}
      </div>

      {error ? (
        <Alert tone="red" title="Gagal memuat data" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => String(r.id)}
          pageSize={15}
          searchPlaceholder="Cari cepat pada hasil…"
          onRowClick={(r) => {
            window.location.href = `/admin/requests/${String(r.id)}`;
          }}
          emptyTitle="Belum ada pengajuan"
          emptyDescription="Pengajuan dari dosen, mahasiswa, dan tenaga kependidikan akan tampil di sini."
        />
      )}

      <p className="text-xs text-slate-500">
        {rows.length} pengajuan dimuat · diperbarui {formatTanggalWaktu(new Date())} WIB
      </p>
    </div>
  );
}
