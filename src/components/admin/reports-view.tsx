"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, FileText, Loader2, RefreshCw, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, Input, Select } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { extractApiError } from "@/components/ui/toast";
import { ACTIVITY_TYPE_LABELS, REQUEST_TYPES } from "@/lib/constants";
import { ALL_STATUSES, STATUS_META } from "@/lib/workflows/status";
import { formatAngka, formatRupiah, formatTanggal } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

const REPORT_OPTIONS = [
  { value: "activities", label: "Rekap Kegiatan" },
  { value: "rooms", label: "Rekap Peminjaman Ruangan" },
  { value: "budget", label: "Rekap Anggaran" },
  { value: "requirements", label: "Rekap Kebutuhan (Konsumsi, Transportasi, dll.)" },
  { value: "documents", label: "Rekap Dokumen" },
  { value: "tasks", label: "Rekap Pekerjaan Administrasi" },
];

export function ReportsView({
  defaultType = "activities",
  showTypeSelector = true,
  defaultFilters = {},
}: {
  defaultType?: string;
  showTypeSelector?: boolean;
  defaultFilters?: Record<string, string>;
}) {
  const [type, setType] = useState(defaultType);
  const [filters, setFilters] = useState<Record<string, string>>({
    year: String(new Date().getFullYear()),
    ...defaultFilters,
  });
  const [columns, setColumns] = useState<{ key: string; header: string; width?: number; format?: string }[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [totals, setTotals] = useState<Record<string, number> | undefined>();
  const [period, setPeriod] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
    return params.toString();
  }, [filters]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/reports/${type}?${queryString}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await extractApiError(res));
      const json = (await res.json()) as {
        data: { columns: any[]; rows: any[]; totals?: Record<string, number>; period: string };
      };
      setColumns(json.data.columns ?? []);
      setRows(json.data.rows ?? []);
      setTotals(json.data.totals);
      setPeriod(json.data.period ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  }, [type, queryString]);

  useEffect(() => {
    void load();
  }, [load]);

  const tableColumns: Column<any>[] = columns.map((c) => ({
    key: c.key,
    header: c.header,
    sortable: true,
    align: c.format === "currency" || c.format === "number" ? ("right" as const) : ("left" as const),
    value: (row) => {
      const value = row[c.key];
      return typeof value === "number" ? value : String(value ?? "");
    },
    render: (row) => {
      const value = row[c.key];
      if (value === null || value === undefined || value === "") return <span className="text-slate-400">-</span>;
      if (c.format === "date") return <span className="whitespace-nowrap text-xs">{formatTanggal(value)}</span>;
      if (c.format === "currency") return <span className="whitespace-nowrap text-xs font-semibold">{formatRupiah(Number(value))}</span>;
      if (c.format === "number") return <span className="text-xs">{formatAngka(Number(value))}</span>;
      if (c.key === "status" || c.key === "requestStatus") return <Badge tone="slate">{STATUS_META[value as keyof typeof STATUS_META]?.label ?? value}</Badge>;
      if (c.key === "isCurrent") return value ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Arsip</Badge>;
      return <span className="text-xs text-slate-700">{String(value)}</span>;
    },
  }));

  const setFilter = (key: string, value: string) => setFilters((f) => ({ ...f, [key]: value }));

  return (
    <div className="space-y-4">
      <Card>
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {showTypeSelector ? (
            <div className="lg:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis laporan</label>
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                {REPORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Tahun</label>
            <Input type="number" value={filters.year ?? ""} onChange={(e) => setFilter("year", e.target.value)} placeholder={String(new Date().getFullYear())} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Bulan</label>
            <Select value={filters.month ?? ""} onChange={(e) => setFilter("month", e.target.value)}>
              <option value="">Seluruh bulan</option>
              {Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: new Date(2000, i, 1).toLocaleDateString("id-ID", { month: "long" }) })).map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Dari tanggal</label>
            <Input type="date" value={filters.from ?? ""} onChange={(e) => setFilter("from", e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Sampai tanggal</label>
            <Input type="date" value={filters.to ?? ""} onChange={(e) => setFilter("to", e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis kegiatan</label>
            <Select value={filters.activityType ?? ""} onChange={(e) => setFilter("activityType", e.target.value)}>
              <option value="">Semua jenis</option>
              {Object.entries(ACTIVITY_TYPE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Status pengajuan</label>
            <Select value={filters.status ?? ""} onChange={(e) => setFilter("status", e.target.value)}>
              <option value="">Semua status</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </div>
          {type === "activities" || type === "budget" ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis pengajuan</label>
              <Select value={filters.requestType ?? ""} onChange={(e) => setFilter("requestType", e.target.value)}>
                <option value="">Semua</option>
                {REQUEST_TYPES.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          {type === "budget" ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Sumber dana</label>
              <Input value={filters.fundingSource ?? ""} onChange={(e) => setFilter("fundingSource", e.target.value)} placeholder="DIPA FAKULTAS" />
            </div>
          ) : null}

          <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Terapkan filter
            </Button>
            <a href={`/api/v1/reports/export?type=${type}&format=xlsx&${queryString}`}>
              <Button variant="success" size="sm">
                <FileSpreadsheet className="size-4" />
                Ekspor Excel (.xlsx)
              </Button>
            </a>
            <a href={`/api/v1/reports/export?type=${type}&format=pdf&${queryString}`}>
              <Button variant="danger" size="sm">
                <FileText className="size-4" />
                Ekspor PDF
              </Button>
            </a>
            {period ? <span className="text-xs text-slate-500">Periode: {period}</span> : null}
          </div>
        </CardBody>
      </Card>

      {totals ? (
        <Card>
          <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <TotalBlock label="Total estimasi" value={Number(totals.estimated ?? 0)} />
            <TotalBlock label="Total diajukan" value={Number(totals.requested ?? 0)} />
            <TotalBlock label="Total disetujui" value={Number(totals.approved ?? 0)} tone="green" />
            <TotalBlock label="Total realisasi" value={Number(totals.realized ?? 0)} tone="violet" />
          </CardBody>
        </Card>
      ) : null}

      {error ? (
        <Alert tone="red" title="Gagal memuat laporan" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Memuat laporan…
        </div>
      ) : (
        <DataTable
          columns={tableColumns}
          rows={rows.map((r, i) => ({ ...r, __index: i }))}
          rowKey={(r) => String(r.id ?? r.registrationNumber ?? r.__index)}
          pageSize={15}
          searchKeys={columns.map((c) => c.key)}
          searchPlaceholder="Cari pada hasil laporan…"
          emptyTitle="Tidak ada data pada periode ini"
          emptyDescription="Ubah filter periode atau jenis laporan untuk melihat data lain."
        />
      )}
    </div>
  );
}

function TotalBlock({ label, value, tone = "slate" }: { label: string; value: number; tone?: "slate" | "green" | "violet" }) {
  return (
    <div
      className={
        tone === "green"
          ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3"
          : tone === "violet"
            ? "rounded-lg border border-violet-200 bg-violet-50 px-4 py-3"
            : "rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
      }
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{formatRupiah(value)}</p>
    </div>
  );
}
