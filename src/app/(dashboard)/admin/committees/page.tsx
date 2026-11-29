"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { RequestStatusBadge } from "@/components/ui/status-badge";
import { formatTanggal } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminCommitteesPage() {
  const columns: ResourceColumn[] = [
    {
      key: "name",
      header: "Panitia",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.name}</p>
          {r.description ? <p className="truncate text-xs text-slate-500">{r.description}</p> : null}
        </div>
      ),
    },
    {
      key: "members",
      header: "Anggota",
      render: (r) => (
        <div className="min-w-0">
          <Badge tone="blue">{(r.members ?? []).length} orang</Badge>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            {(r.members ?? []).map((m: any) => `${m.name}${m.position ? ` (${m.position})` : ""}`).join(", ") || "-"}
          </p>
        </div>
      ),
    },
    {
      key: "registrationNumber",
      header: "Pengajuan",
      render: (r) => (
        <div className="min-w-0">
          <Link href={`/admin/requests/${r.requestId}`} className="text-xs font-semibold text-brand-700 hover:underline">
            {r.registrationNumber ?? "Draft"}
          </Link>
          <div className="mt-1">
            <RequestStatusBadge status={r.requestStatus} />
          </div>
        </div>
      ),
    },
    { key: "createdAt", header: "Dibuat", sortable: true, value: (r) => r.createdAt, render: (r) => <span className="text-xs text-slate-500">{formatTanggal(r.createdAt)}</span> },
  ];

  const create: ActionDef = {
    label: "Tetapkan panitia",
    url: "/api/v1/committees",
    dialog: {
      title: "Tetapkan panitia kegiatan",
      description: "Kegiatan akhir pekan memerlukan penugasan panitia sesuai aturan fakultas.",
      fields: [
        { name: "requestId", label: "ID pengajuan", type: "text", required: true, colSpan: 2, hint: "Salin UUID pengajuan dari halaman detail (terdapat pada URL)" },
        { name: "name", label: "Nama panitia / kelompok", type: "text", required: true, colSpan: 2 },
        { name: "description", label: "Keterangan", type: "textarea", colSpan: 2 },
        {
          name: "membersText",
          label: "Anggota panitia",
          type: "textarea",
          colSpan: 2,
          hint: "Satu baris per anggota dengan format: Nama | Jabatan | NIP/NIM | Email | Telepon",
        },
      ],
      transform: (values) => ({
        requestId: values.requestId,
        name: values.name,
        description: values.description,
        members: String(values.membersText ?? "")
          .split("\n")
          .map((line: string) => line.trim())
          .filter(Boolean)
          .map((line: string) => {
            const [name, position, nipNim, email, phone] = line.split("|").map((v) => (v ?? "").trim());
            return { name: name || "Anggota", position: position ?? "", nipNim: nipNim ?? "", email: email ?? "", phone: phone ?? "" };
          }),
      }),
    },
  };

  const remove: ActionDef = {
    label: "Hapus",
    method: "DELETE",
    url: (r) => `/api/v1/committees?id=${r.id}`,
    variant: "danger",
    confirm: "Hapus data panitia beserta anggotanya?",
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manajemen Panitia"
        description="Tetapkan dan pantau susunan panitia setiap kegiatan fakultas."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Manajemen Panitia</span></span>}
      />
      <ResourceTable
        endpoint="/api/v1/committees"
        columns={columns}
        create={create}
        actions={[remove]}
        searchableKeys={["name", "description", "registrationNumber"]}
        pageSize={10}
        emptyTitle="Belum ada panitia ditetapkan"
        emptyDescription="Tetapkan panitia untuk kegiatan yang memerlukan penugasan."
      />
      <p className="flex items-center gap-2 text-xs text-slate-500">
        <Users className="size-3.5" />
        Panitia juga dapat ditetapkan melalui tab &quot;Panitia&quot; pada halaman detail pengajuan.
      </p>
    </div>
  );
}
