"use client";

import Link from "next/link";
import { Download, FileText, Trash2 } from "lucide-react";
import { Badge, Button, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { DOCUMENT_TYPES } from "@/lib/constants";
import { formatTanggalWaktu } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminDocumentsPage() {
  const columns: ResourceColumn[] = [
    {
      key: "title",
      header: "Dokumen",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.title}</p>
          <p className="truncate text-xs text-slate-500">{r.fileName}</p>
        </div>
      ),
    },
    { key: "documentType", header: "Jenis", sortable: true, render: (r) => <Badge tone="blue">{DOCUMENT_TYPES.find((d) => d.code === r.documentType)?.label ?? r.documentType}</Badge> },
    {
      key: "activityName",
      header: "Kegiatan",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-700">{r.activityName ?? "-"}</p>
          {r.requestId ? (
            <Link href={`/admin/requests/${r.requestId}`} className="text-[11px] text-brand-700 hover:underline">
              {r.registrationNumber ?? "Draft"}
            </Link>
          ) : null}
        </div>
      ),
    },
    { key: "uploader", header: "Pengunggah", hideOnMobile: true, render: (r) => <span className="text-xs">{r.uploader ?? "-"}</span> },
    { key: "version", header: "Versi", align: "center", render: (r) => <span className="text-xs">v{r.version}</span> },
    { key: "isCurrent", header: "Status", render: (r) => (r.isCurrent ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Arsip</Badge>) },
    { key: "sizeBytes", header: "Ukuran", align: "right", hideOnMobile: true, render: (r) => <span className="text-xs">{(Number(r.sizeBytes) / 1024).toFixed(1)} KB</span> },
    { key: "createdAt", header: "Diunggah", sortable: true, value: (r) => r.createdAt, render: (r) => <span className="text-xs text-slate-500">{formatTanggalWaktu(r.createdAt)}</span> },
    {
      key: "id",
      header: "Unduh",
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

  const deactivate: ActionDef = {
    label: "Nonaktifkan",
    method: "DELETE",
    url: (r) => `/api/v1/documents?id=${r.id}`,
    icon: <Trash2 className="size-3.5" />,
    variant: "danger",
    show: (r: any) => Boolean(r.isCurrent),
    confirm: "Nonaktifkan dokumen ini? Berkas fisik tetap tersimpan untuk keperluan audit.",
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manajemen Dokumen"
        description="Seluruh dokumen kegiatan: proposal, TOR, rundown, surat undangan, surat tugas, SPPD, daftar hadir, MOM, laporan, dan dokumentasi."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Manajemen Dokumen</span></span>}
      />
      <ResourceTable
        endpoint="/api/v1/documents"
        extraQuery={{ scope: "all" }}
        columns={columns}
        actions={[deactivate]}
        searchableKeys={["title", "fileName", "activityName", "registrationNumber", "uploader"]}
        filters={[{ name: "documentType", label: "Jenis dokumen", type: "select", options: DOCUMENT_TYPES.map((d) => ({ value: d.code, label: d.label })) }]}
        pageSize={12}
        emptyTitle="Belum ada dokumen"
        emptyDescription="Dokumen yang diunggah pengusul maupun admin akan tampil di sini."
      />
      <p className="flex items-center gap-2 text-xs text-slate-500">
        <FileText className="size-3.5" />
        Dokumen disimpan pada penyimpanan privat. Unduhan memerlukan sesi aktif atau signed URL berjangka waktu pendek.
      </p>
    </div>
  );
}
