"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileText, Loader2, RefreshCw, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, EmptyState, PageHeader, Select } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DOCUMENT_TYPES } from "@/lib/constants";
import { formatTanggalWaktu } from "@/lib/utils";
import { extractApiError } from "@/components/ui/toast";

type Row = Record<string, any>;

export default function MyDocumentsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (type) params.set("documentType", type);
      const res = await fetch(`/api/v1/documents?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await extractApiError(res));
      const json = (await res.json()) as { data: { items: Row[]; documentTypes: string[] } };
      setRows(json.data.items ?? []);
      setTypes(json.data.documentTypes ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat dokumen");
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<Row>[] = [
    {
      key: "title",
      header: "Judul dokumen",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.title}</p>
          <p className="truncate text-xs text-slate-500">{r.fileName}</p>
        </div>
      ),
    },
    {
      key: "documentType",
      header: "Jenis",
      sortable: true,
      render: (r) => <Badge tone="blue">{DOCUMENT_TYPES.find((d) => d.code === r.documentType)?.label ?? r.documentType}</Badge>,
    },
    {
      key: "activityName",
      header: "Kegiatan",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-700">{r.activityName ?? "-"}</p>
          {r.registrationNumber ? (
            <Link href={`/requests/${r.requestId}`} className="text-[11px] text-brand-700 hover:underline">
              {r.registrationNumber}
            </Link>
          ) : null}
        </div>
      ),
      hideOnMobile: true,
    },
    { key: "version", header: "Versi", align: "center", render: (r) => <span className="text-xs">v{r.version}</span> },
    {
      key: "isCurrent",
      header: "Status",
      render: (r) => (r.isCurrent ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Arsip</Badge>),
    },
    {
      key: "sizeBytes",
      header: "Ukuran",
      sortable: true,
      align: "right",
      render: (r) => <span className="text-xs">{(Number(r.sizeBytes) / 1024).toFixed(1)} KB</span>,
      hideOnMobile: true,
    },
    {
      key: "createdAt",
      header: "Diunggah",
      sortable: true,
      value: (r) => r.createdAt,
      render: (r) => <span className="text-xs text-slate-500">{formatTanggalWaktu(r.createdAt)}</span>,
      hideOnMobile: true,
    },
    {
      key: "id",
      header: "Aksi",
      align: "right",
      render: (r) => (
        <a href={`/api/v1/documents/${r.id}/download`} target="_blank" rel="noreferrer">
          <Button size="sm" variant="secondary">
            <Download className="size-4" />
            Unduh
          </Button>
        </a>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dokumen Saya"
        description="Seluruh dokumen yang Anda unggah tersimpan pada penyimpanan privat dengan versioning otomatis."
        breadcrumb={<span>Dashboard <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Dokumen Saya</span></span>}
        actions={
          <Button variant="secondary" onClick={() => void load()}>
            <RefreshCw className="size-4" />
            Muat ulang
          </Button>
        }
      />

      {error ? (
        <Alert tone="red" title="Gagal memuat dokumen" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      <Card>
        <CardBody className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-64">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Filter jenis dokumen</label>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Semua jenis</option>
              {(types.length ? types : DOCUMENT_TYPES.map((d) => d.code)).map((code) => (
                <option key={code} value={code}>
                  {DOCUMENT_TYPES.find((d) => d.code === code)?.label ?? code}
                </option>
              ))}
            </Select>
          </div>
          <p className="text-xs text-slate-500">
            {rows.length} dokumen · Unduhan dilindungi signed URL dan pemeriksaan hak akses di server.
          </p>
        </CardBody>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Memuat dokumen…
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => String(r.id)}
          pageSize={10}
          searchPlaceholder="Cari judul atau nama berkas…"
          searchKeys={["title", "fileName", "activityName", "registrationNumber"]}
          emptyTitle="Belum ada dokumen"
          emptyDescription="Unggah proposal, TOR, rundown, atau laporan kegiatan melalui halaman detail pengajuan."
          emptyAction={
            <Link href="/requests/new">
              <Button size="sm">Buat Pengajuan</Button>
            </Link>
          }
        />
      )}

      <EmptyState
        className="hidden"
        icon={<FileText className="size-6" />}
        title=" "
      />
    </div>
  );
}
