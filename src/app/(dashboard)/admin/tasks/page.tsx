"use client";

import { PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/ui/status-badge";
import { TASK_TYPE_LABELS } from "@/lib/constants";
import { formatTanggalWaktu, relativeTime } from "@/lib/utils";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminTasksPage() {
  const columns: ResourceColumn[] = [
    {
      key: "title",
      header: "Nama tugas",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.title}</p>
          <p className="truncate text-xs text-slate-500">{TASK_TYPE_LABELS[r.taskType] ?? r.taskType}</p>
        </div>
      ),
    },
    { key: "assigneeName", header: "PIC", render: (r) => <span className="text-xs">{r.assigneeName ?? "Belum ditetapkan"}</span> },
    {
      key: "registrationNumber",
      header: "Pengajuan",
      hideOnMobile: true,
      render: (r) =>
        r.requestId ? (
          <Link href={`/admin/requests/${r.requestId}`} className="text-xs font-semibold text-brand-700 hover:underline">
            {r.registrationNumber ?? "Draft"}
          </Link>
        ) : (
          <span className="text-xs text-slate-400">Umum</span>
        ),
    },
    { key: "dueDate", header: "Tenggat", sortable: true, value: (r) => r.dueDate ?? "", render: (r) => <span className="text-xs">{r.dueDate ? formatTanggalWaktu(r.dueDate) : "-"}</span> },
    { key: "priority", header: "Prioritas", render: (r) => <TaskPriorityBadge priority={r.priority} /> },
    { key: "status", header: "Status", sortable: true, render: (r) => <TaskStatusBadge status={r.status} /> },
    { key: "createdAt", header: "Dibuat", hideOnMobile: true, render: (r) => <span className="text-xs text-slate-500">{relativeTime(r.createdAt)}</span> },
  ];

  const create: ActionDef = {
    label: "Buat tugas",
    url: "/api/v1/tasks",
    dialog: {
      title: "Buat penugasan internal",
      description: "Tugas dapat dikaitkan dengan pengajuan tertentu dan ditujukan kepada petugas administrasi.",
      fields: [
        { name: "title", label: "Nama tugas", type: "text", required: true, colSpan: 2 },
        {
          name: "taskType",
          label: "Jenis tugas",
          type: "select",
          defaultValue: "LAINNYA",
          options: Object.entries(TASK_TYPE_LABELS).map(([value, label]) => ({ value, label })),
        },
        { name: "priority", label: "Prioritas", type: "select", defaultValue: "NORMAL", options: [{ value: "RENDAH", label: "Rendah" }, { value: "NORMAL", label: "Normal" }, { value: "TINGGI", label: "Tinggi" }, { value: "MENDESAK", label: "Mendesak" }] },
        { name: "dueDate", label: "Tenggat", type: "datetime", hint: "Kosongkan bila tidak memiliki tenggat" },
        { name: "requestId", label: "ID pengajuan (opsional)", type: "text", hint: "Tempel UUID pengajuan terkait" },
        { name: "assigneeId", label: "ID petugas / PIC (opsional)", type: "text", hint: "Tempel UUID pengguna dari menu Manajemen Pengguna" },
        { name: "description", label: "Deskripsi", type: "textarea", colSpan: 2 },
        { name: "notes", label: "Catatan", type: "textarea", colSpan: 2 },
      ],
      transform: (values) => ({
        ...values,
        requestId: values.requestId || null,
        assigneeId: values.assigneeId || null,
        dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : null,
      }),
    },
  };

  const start: ActionDef = {
    label: "Mulai",
    method: "PATCH",
    url: (r) => `/api/v1/tasks/${r.id}`,
    body: () => ({ status: "IN_PROGRESS", notes: "Tugas mulai dikerjakan" }),
    show: (r: any) => r.status === "PENDING",
    variant: "outline",
  };

  const complete: ActionDef = {
    label: "Selesaikan",
    method: "PATCH",
    url: (r) => `/api/v1/tasks/${r.id}`,
    variant: "success",
    show: (r: any) => r.status !== "COMPLETED" && r.status !== "CANCELLED",
    dialog: {
      title: "Tandai tugas selesai",
      description: "Riwayat penyelesaian tercatat beserta petugas dan waktunya.",
      fields: [{ name: "notes", label: "Catatan penyelesaian", type: "textarea", colSpan: 2 }],
      transform: (values) => ({ ...values, status: "COMPLETED" }),
    },
  };

  const cancel: ActionDef = {
    label: "Batalkan",
    method: "PATCH",
    url: (r) => `/api/v1/tasks/${r.id}`,
    body: () => ({ status: "CANCELLED", notes: "Tugas dibatalkan" }),
    variant: "danger",
    show: (r: any) => r.status !== "CANCELLED",
    confirm: "Batalkan tugas ini?",
  };

  const remove: ActionDef = {
    label: "Hapus",
    method: "DELETE",
    url: (r) => `/api/v1/tasks/${r.id}`,
    variant: "ghost",
    confirm: "Hapus tugas beserta riwayatnya?",
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Penugasan Internal"
        description="Kelola tugas administrasi: memeriksa TOR, surat undangan, surat tugas, panitia, kebutuhan ruangan, konsumsi, transportasi, daftar hadir, dan laporan."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Penugasan Internal</span></span>}
      />
      <ResourceTable
        endpoint="/api/v1/tasks"
        extraQuery={{ scope: "all" }}
        columns={columns}
        create={create}
        actions={[start, complete, cancel, remove]}
        searchableKeys={["title", "assigneeName", "registrationNumber"]}
        filters={[
          { name: "status", label: "Status", type: "select", options: [{ value: "PENDING", label: "Menunggu" }, { value: "IN_PROGRESS", label: "Dikerjakan" }, { value: "COMPLETED", label: "Selesai" }, { value: "CANCELLED", label: "Dibatalkan" }] },
        ]}
        pageSize={12}
        emptyTitle="Belum ada penugasan"
        emptyDescription="Buat tugas untuk mendistribusikan pekerjaan administrasi kegiatan."
      />
    </div>
  );
}
