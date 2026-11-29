"use client";

import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { RequirementStatusBadge, RequestStatusBadge } from "@/components/ui/status-badge";
import { REQUIREMENT_TYPES } from "@/lib/constants";
import { formatAngka, formatTanggal } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminRequirementsPage() {
  const columns: ResourceColumn[] = [
    {
      key: "requirementType",
      header: "Jenis kebutuhan",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{REQUIREMENT_TYPES.find((t) => t.code === r.requirementType)?.label ?? r.requirementType}</p>
          <p className="truncate text-xs text-slate-500">
            {r.details
              ? Object.entries(r.details as Record<string, unknown>)
                  .filter(([, v]) => v)
                  .map(([k, v]) => `${k}: ${String(v)}`)
                  .join(" · ")
              : "-"}
          </p>
        </div>
      ),
    },
    { key: "quantity", header: "Jumlah", align: "right", render: (r) => `${formatAngka(r.quantity)} ${r.unit ?? ""}` },
    {
      key: "activityName",
      header: "Kegiatan",
      render: (r) => (
        <div className="min-w-0">
          <Link href={`/admin/requests/${r.requestId}`} className="truncate text-xs font-semibold text-brand-700 hover:underline">
            {r.activityName ?? "Peminjaman ruangan"}
          </Link>
          <p className="truncate text-[11px] text-slate-500">{r.registrationNumber ?? "Draft"}</p>
        </div>
      ),
    },
    { key: "startDate", header: "Tanggal kegiatan", hideOnMobile: true, render: (r) => <span className="text-xs">{r.startDate ? formatTanggal(r.startDate) : "-"}</span> },
    { key: "requestStatus", header: "Status pengajuan", hideOnMobile: true, render: (r) => <RequestStatusBadge status={r.requestStatus} /> },
    { key: "notes", header: "Catatan", hideOnMobile: true, render: (r) => <span className="text-xs text-slate-600">{r.notes ?? "-"}</span> },
    { key: "status", header: "Status", render: (r) => <RequirementStatusBadge status={r.status} /> },
  ];

  const update: ActionDef = {
    label: "Perbarui",
    method: "PATCH",
    url: "/api/v1/requirements",
    icon: <ListChecks className="size-3.5" />,
    dialog: {
      title: "Perbarui status pemenuhan kebutuhan",
      description: "Perubahan dicatat pada audit trail beserta administrator yang memproses.",
      fields: [
        {
          name: "status",
          label: "Status",
          type: "select",
          required: true,
          from: (r) => r.status,
          options: [
            { value: "PENDING", label: "Menunggu" },
            { value: "READY", label: "Siap" },
            { value: "FULFILLED", label: "Terpenuhi" },
            { value: "REJECTED", label: "Ditolak" },
          ],
        },
        { name: "notes", label: "Catatan pemenuhan", type: "textarea", colSpan: 2, from: (r) => r.notes ?? "" },
      ],
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kebutuhan Kegiatan"
        description="Pantau dan penuhi kebutuhan konsumsi, transportasi, narasumber, peralatan, laboratorium, dokumentasi, dan publikasi seluruh kegiatan."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Kebutuhan Kegiatan</span></span>}
      />
      <ResourceTable
        endpoint="/api/v1/requirements"
        columns={columns}
        actions={[update]}
        searchableKeys={["requirementType", "activityName", "registrationNumber", "notes"]}
        filters={[
          { name: "requirementType", label: "Jenis kebutuhan", type: "select", options: REQUIREMENT_TYPES.map((t) => ({ value: t.code, label: t.label })) },
          { name: "status", label: "Status", type: "select", options: [{ value: "PENDING", label: "Menunggu" }, { value: "READY", label: "Siap" }, { value: "FULFILLED", label: "Terpenuhi" }, { value: "REJECTED", label: "Ditolak" }] },
        ]}
        pageSize={12}
        summary={(rows: any[]) => {
          const grouped = rows.reduce<Record<string, number>>((acc, r) => {
            acc[r.requirementType] = (acc[r.requirementType] ?? 0) + Number(r.quantity ?? 0);
            return acc;
          }, {});
          return (
            <div className="flex flex-wrap gap-2">
              {Object.entries(grouped).map(([code, qty]) => (
                <Badge key={code} tone="blue">
                  {REQUIREMENT_TYPES.find((t) => t.code === code)?.label ?? code}: {formatAngka(qty)}
                </Badge>
              ))}
            </div>
          );
        }}
        emptyTitle="Belum ada kebutuhan tercatat"
        emptyDescription="Kebutuhan diisi pengusul pada langkah 7 formulir pengajuan."
      />
    </div>
  );
}
