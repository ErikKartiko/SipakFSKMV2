"use client";

import { CalendarDays } from "lucide-react";
import { Alert, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { Badge } from "@/components/ui/primitives";
import { formatTanggal } from "@/lib/utils";

export default function AdminHolidaysPage() {
  const columns: ResourceColumn[] = [
    { key: "holidayDate", header: "Tanggal", sortable: true, render: (r) => <span className="font-semibold text-slate-800">{formatTanggal(r.holidayDate)}</span> },
    { key: "name", header: "Nama hari libur", sortable: true },
    {
      key: "type",
      header: "Jenis",
      render: (r) => (
        <Badge tone={r.type === "NATIONAL" ? "blue" : r.type === "CUTI_BERSAMA" ? "amber" : "slate"}>
          {r.type === "NATIONAL" ? "Libur Nasional" : r.type === "CUTI_BERSAMA" ? "Cuti Bersama" : "Libur Fakultas"}
        </Badge>
      ),
    },
  ];

  const create: ActionDef = {
    label: "Tambah hari libur",
    url: "/api/v1/holidays",
    dialog: {
      title: "Tambah hari libur",
      description: "Hari libur diperhitungkan otomatis pada aturan minimal hari kerja pengajuan.",
      fields: [
        { name: "holidayDate", label: "Tanggal", type: "date", required: true },
        {
          name: "type",
          label: "Jenis",
          type: "select",
          defaultValue: "NATIONAL",
          options: [
            { value: "NATIONAL", label: "Libur Nasional" },
            { value: "CUTI_BERSAMA", label: "Cuti Bersama" },
            { value: "FAKULTAS", label: "Libur Fakultas" },
          ],
        },
        { name: "name", label: "Nama hari libur", type: "text", required: true, colSpan: 2 },
      ],
    },
  };

  const remove: ActionDef = {
    label: "Hapus",
    method: "DELETE",
    url: (r) => `/api/v1/holidays?id=${r.id}`,
    variant: "danger",
    confirm: "Hapus hari libur ini?",
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kalender Hari Libur"
        description="Hari libur tidak dihitung sebagai hari kerja pada aturan lead time pengajuan kegiatan dan peminjaman ruangan."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Hari Libur</span></span>}
      />
      <Alert tone="amber" title="Data awal perlu diverifikasi" icon={<CalendarDays className="size-4" />}>
        Sebagian tanggal libur keagamaan pada data awal ditandai &quot;perlu verifikasi&quot;. Super Admin wajib
        menyesuaikan dengan kalender resmi pemerintah sebelum digunakan sebagai dasar penolakan pengajuan.
      </Alert>
      <ResourceTable
        endpoint="/api/v1/holidays"
        columns={columns}
        create={create}
        actions={[remove]}
        searchableKeys={["name"]}
        pageSize={15}
        emptyTitle="Belum ada hari libur terdaftar"
        emptyDescription="Tambahkan hari libur nasional, cuti bersama, atau libur fakultas."
      />
    </div>
  );
}
