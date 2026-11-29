"use client";

import { ScrollText } from "lucide-react";
import { Alert, Badge, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ResourceColumn } from "@/components/admin/resource-table";
import { formatTanggalWaktu } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminAuditPage() {
  const columns: ResourceColumn[] = [
    { key: "createdAt", header: "Waktu", sortable: true, value: (r) => r.createdAt, render: (r) => <span className="whitespace-nowrap text-xs">{formatTanggalWaktu(r.createdAt)}</span> },
    { key: "actorName", header: "Pelaku", sortable: true, render: (r) => <span className="text-xs font-semibold text-slate-800">{r.actorName ?? "Sistem"}</span> },
    { key: "action", header: "Tindakan", sortable: true, render: (r) => <Badge tone="blue">{r.action}</Badge> },
    { key: "entityType", header: "Entitas", render: (r) => <span className="text-xs">{r.entityType}</span> },
    { key: "description", header: "Keterangan", render: (r) => <span className="text-xs text-slate-600">{r.description ?? "-"}</span> },
    { key: "ipAddress", header: "IP", hideOnMobile: true, render: (r) => <span className="text-[11px] text-slate-500">{r.ipAddress ?? "-"}</span> },
    {
      key: "metadata",
      header: "Metadata",
      hideOnMobile: true,
      render: (r: any) => (
        <span className="line-clamp-2 max-w-[18rem] text-[11px] text-slate-500">
          {r.metadata ? JSON.stringify(r.metadata) : "-"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Trail"
        description="Rekam jejak seluruh aktivitas penting: login, perubahan data, tindakan persetujuan, pengecualian aturan, unggah dokumen, dan ekspor laporan."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Audit Trail</span></span>}
      />
      <Alert tone="blue" icon={<ScrollText className="size-4" />} title="Jejak audit tidak dapat diubah">
        Setiap baris mencatat pelaku, waktu, tindakan, entitas, keterangan, alamat IP, dan metadata perubahan. Data ini
        digunakan untuk penelusuran riwayat persetujuan dan revisi.
      </Alert>
      <ResourceTable
        endpoint="/api/v1/audit-logs"
        columns={columns}
        searchableKeys={["actorName", "action", "description", "entityType"]}
        filters={[
          { name: "entityType", label: "Entitas", type: "select", options: ["request", "user", "room", "building", "document", "internal_task", "room_booking", "system_settings", "holiday", "committee", "report", "budget", "activity_requirement", "room_blackout", "system"].map((v) => ({ value: v, label: v })) },
          { name: "from", label: "Dari tanggal", type: "date" },
          { name: "to", label: "Sampai tanggal", type: "date" },
        ]}
        pageSize={20}
        emptyTitle="Belum ada aktivitas tercatat"
        emptyDescription="Aktivitas pengguna dan admin akan tercatat otomatis di sini."
      />
    </div>
  );
}
