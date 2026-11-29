"use client";

import Link from "next/link";
import { Coins, FileSpreadsheet, FileText } from "lucide-react";
import { Alert, Badge, Button, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { FundStatusBadge, RequestStatusBadge } from "@/components/ui/status-badge";
import { ACTIVITY_TYPE_LABELS, FUND_STATUSES, FUNDING_SOURCES } from "@/lib/constants";
import { formatRupiah, formatTanggal } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminBudgetsPage() {
  const columns: ResourceColumn[] = [
    {
      key: "name",
      header: "Kegiatan",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <Link href={`/admin/requests/${r.requestId}`} className="truncate font-semibold text-brand-700 hover:underline">
            {r.name}
          </Link>
          <p className="truncate text-xs text-slate-500">
            {r.registrationNumber ?? "Draft"} · {ACTIVITY_TYPE_LABELS[r.activityType] ?? r.activityType} · {r.proposerName}
          </p>
        </div>
      ),
    },
    { key: "startDate", header: "Tanggal", sortable: true, render: (r) => <span className="text-xs">{formatTanggal(r.startDate)}</span> },
    { key: "programStudi", header: "Prodi/Unit", hideOnMobile: true, render: (r) => <span className="text-xs">{r.programStudi ?? "-"}</span> },
    { key: "fundingSource", header: "Sumber dana", sortable: true, render: (r) => <span className="text-xs">{r.fundingSource ?? "-"}</span> },
    { key: "fundStatus", header: "Status dana", render: (r) => <FundStatusBadge status={r.fundStatus} /> },
    { key: "estimatedAmount", header: "Estimasi", align: "right", sortable: true, value: (r) => Number(r.estimatedAmount ?? 0), render: (r) => <span className="text-xs">{formatRupiah(Number(r.estimatedAmount ?? 0))}</span> },
    { key: "requestedAmount", header: "Diajukan", align: "right", sortable: true, value: (r) => Number(r.requestedAmount ?? 0), render: (r) => <span className="text-xs">{formatRupiah(Number(r.requestedAmount ?? 0))}</span> },
    { key: "approvedAmount", header: "Disetujui", align: "right", sortable: true, value: (r) => Number(r.approvedAmount ?? 0), render: (r) => <span className="text-xs font-semibold text-emerald-700">{formatRupiah(Number(r.approvedAmount ?? 0))}</span> },
    { key: "realizedAmount", header: "Realisasi", align: "right", value: (r) => Number(r.realizedAmount ?? 0), render: (r) => <span className="text-xs">{formatRupiah(Number(r.realizedAmount ?? 0))}</span>, hideOnMobile: true },
    { key: "status", header: "Status pengajuan", render: (r) => <RequestStatusBadge status={r.status} /> },
  ];

  const manage: ActionDef = {
    label: "Kelola",
    method: "PUT",
    url: (r) => `/api/v1/requests/${r.requestId}/budget`,
    icon: <Coins className="size-3.5" />,
    dialog: {
      title: "Kelola anggaran kegiatan",
      description: "Status dana, nominal persetujuan, dan realisasi hanya dapat diubah administrator.",
      fields: [
        { name: "fundingSource", label: "Sumber pendanaan", type: "select", from: (r) => r.fundingSource ?? "", options: FUNDING_SOURCES.map((s) => ({ value: s, label: s })) },
        { name: "fundStatus", label: "Status ketersediaan dana", type: "select", from: (r) => r.fundStatus ?? "UNKNOWN", options: FUND_STATUSES.map((s) => ({ value: s.code, label: s.label })) },
        { name: "estimatedAmount", label: "Estimasi anggaran (Rp)", type: "number", from: (r) => Number(r.estimatedAmount ?? 0) },
        { name: "requestedAmount", label: "Anggaran diajukan (Rp)", type: "number", from: (r) => Number(r.requestedAmount ?? 0) },
        { name: "approvedAmount", label: "Anggaran disetujui (Rp)", type: "number", from: (r) => Number(r.approvedAmount ?? 0) },
        { name: "realizedAmount", label: "Realisasi (Rp)", type: "number", from: (r) => Number(r.realizedAmount ?? 0) },
        { name: "notes", label: "Keterangan anggaran", type: "textarea", colSpan: 2, from: (r) => r.notes ?? "" },
      ],
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Anggaran Kegiatan"
        description="Kelola sumber pendanaan, status dana, estimasi, persetujuan, dan realisasi anggaran seluruh kegiatan fakultas."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Anggaran</span></span>}
        actions={
          <>
            <a href="/api/v1/reports/export?type=budget&format=xlsx">
              <Button variant="secondary">
                <FileSpreadsheet className="size-4" />
                Excel
              </Button>
            </a>
            <a href="/api/v1/reports/export?type=budget&format=pdf">
              <Button variant="secondary">
                <FileText className="size-4" />
                PDF
              </Button>
            </a>
          </>
        }
      />

      <Alert tone="blue" title="Informasi estimasi dan realisasi dipisahkan">
        Kolom <Badge tone="slate">Estimasi</Badge> <Badge tone="blue">Diajukan</Badge> berasal dari pengusul, sedangkan{" "}
        <Badge tone="green">Disetujui</Badge> dan <Badge tone="slate">Realisasi</Badge> dicatat administrator. SIPAK
        tidak melakukan pencairan dana atau transaksi keuangan.
      </Alert>

      <ResourceTable
        endpoint="/api/v1/reports/budget"
        dataKey="rows"
        columns={columns}
        actions={[manage]}
        searchableKeys={["name", "registrationNumber", "proposerName", "fundingSource"]}
        filters={[
          { name: "year", label: "Tahun", type: "number", placeholder: new Date().getFullYear().toString() },
          { name: "month", label: "Bulan", type: "select", options: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: new Date(2000, i, 1).toLocaleDateString("id-ID", { month: "long" }) })) },
          { name: "fundingSource", label: "Sumber dana", type: "select", options: FUNDING_SOURCES.map((s) => ({ value: s, label: s })) },
          { name: "status", label: "Status pengajuan", type: "select", options: [{ value: "WAITING_BUDGET", label: "Menunggu Anggaran" }, { value: "APPROVED", label: "Disetujui" }, { value: "COMPLETED", label: "Selesai" }, { value: "CLOSED", label: "Ditutup" }] },
        ]}
        pageSize={12}
        summary={(rows: any[]) => {
          const sum = (key: string) => rows.reduce((acc, r) => acc + Number(r[key] ?? 0), 0);
          return (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TotalBlock label="Total estimasi" value={sum("estimatedAmount")} />
              <TotalBlock label="Total diajukan" value={sum("requestedAmount")} />
              <TotalBlock label="Total disetujui" value={sum("approvedAmount")} tone="green" />
              <TotalBlock label="Total realisasi" value={sum("realizedAmount")} tone="violet" />
            </div>
          );
        }}
        emptyTitle="Belum ada data anggaran"
        emptyDescription="Data anggaran muncul setelah pengusul mengisi langkah anggaran pada formulir pengajuan."
      />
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
