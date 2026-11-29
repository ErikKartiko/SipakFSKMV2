"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, UserCog, UserX } from "lucide-react";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { ROLES } from "@/lib/constants";
import { formatTanggal } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function AdminUsersPage() {
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [roles, setRoles] = useState<{ code: string; name: string }[]>([]);

  useEffect(() => {
    fetch("/api/v1/users?pageSize=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.data) return;
        setDepartments(json.data.departments ?? []);
        setRoles(json.data.roles ?? []);
      })
      .catch(() => undefined);
  }, []);

  const departmentOptions = departments.map((d) => ({ value: d.id, label: d.name }));
  const roleOptions = (roles.length ? roles : ROLES.map((r) => ({ code: r.code, name: r.name }))).map((r) => ({
    value: r.code,
    label: r.name,
  }));

  const columns: ResourceColumn[] = [
    {
      key: "fullName",
      header: "Pengguna",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{r.fullName}</p>
          <p className="truncate text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    { key: "nipNim", header: "NIP / NIM", hideOnMobile: true, render: (r) => <span className="text-xs">{r.nipNim ?? "-"}</span> },
    { key: "departmentName", header: "Prodi / Unit", hideOnMobile: true, render: (r) => <span className="text-xs">{r.departmentName ?? "-"}</span> },
    {
      key: "userType",
      header: "Jenis",
      render: (r) => <Badge tone="slate">{r.userType === "STUDENT" ? "Mahasiswa" : r.userType === "LECTURER" ? "Dosen" : "Tendik"}</Badge>,
    },
    {
      key: "roles",
      header: "Peran",
      render: (r) => (
        <div className="flex max-w-[16rem] flex-wrap gap-1">
          {(r.roles ?? []).map((code: string) => (
            <Badge key={code} tone="blue">
              {ROLES.find((x) => x.code === code)?.name ?? code}
            </Badge>
          ))}
          {(r.roles ?? []).length === 0 ? <Badge tone="amber">Tanpa peran</Badge> : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) =>
        r.status === "ACTIVE" ? <Badge tone="green">Aktif</Badge> : r.status === "PENDING" ? <Badge tone="amber">Menunggu aktivasi</Badge> : <Badge tone="red">Nonaktif</Badge>,
    },
    { key: "lastLoginAt", header: "Login terakhir", hideOnMobile: true, render: (r) => <span className="text-xs text-slate-500">{r.lastLoginAt ? formatTanggal(r.lastLoginAt) : "Belum pernah"}</span> },
  ];

  const create: ActionDef = {
    label: "Tambah pengguna",
    url: "/api/v1/users",
    dialog: {
      title: "Tambah pengguna baru",
      description: "Kata sandi awal wajib diganti pengguna pada login pertama (ditandai must_change_password).",
      fields: [
        { name: "fullName", label: "Nama lengkap", type: "text", required: true, colSpan: 2 },
        { name: "email", label: "Email institusi", type: "text", required: true },
        { name: "password", label: "Kata sandi awal", type: "text", required: true, hint: "Minimal 8 karakter" },
        { name: "nipNim", label: "NIP / NIM", type: "text" },
        { name: "phone", label: "Nomor telepon", type: "text" },
        { name: "departmentId", label: "Program studi / unit", type: "select", options: departmentOptions },
        {
          name: "userType",
          label: "Jenis pengguna",
          type: "select",
          defaultValue: "STUDENT",
          options: [
            { value: "STUDENT", label: "Mahasiswa" },
            { value: "LECTURER", label: "Dosen" },
            { value: "STAFF", label: "Tenaga Kependidikan" },
          ],
        },
        { name: "rolesText", label: "Peran", type: "text", required: true, colSpan: 2, hint: `Pisahkan dengan koma. Tersedia: ${roleOptions.map((r) => r.value).join(", ")}` },
      ],
      transform: (values) => ({
        ...values,
        departmentId: values.departmentId || null,
        roles: String(values.rolesText ?? "")
          .split(",")
          .map((v: string) => v.trim().toUpperCase())
          .filter(Boolean),
      }),
    },
  };

  const edit: ActionDef = {
    label: "Ubah",
    method: "PATCH",
    url: (r) => `/api/v1/users/${r.id}`,
    icon: <UserCog className="size-3.5" />,
    dialog: {
      title: "Ubah data pengguna",
      fields: [
        { name: "fullName", label: "Nama lengkap", type: "text", required: true, from: (r) => r.fullName, colSpan: 2 },
        { name: "nipNim", label: "NIP / NIM", type: "text", from: (r) => r.nipNim ?? "" },
        { name: "phone", label: "Telepon", type: "text", from: (r) => r.phone ?? "" },
        { name: "departmentId", label: "Program studi / unit", type: "select", options: departmentOptions, from: (r) => r.departmentId ?? "" },
        {
          name: "userType",
          label: "Jenis pengguna",
          type: "select",
          from: (r) => r.userType,
          options: [
            { value: "STUDENT", label: "Mahasiswa" },
            { value: "LECTURER", label: "Dosen" },
            { value: "STAFF", label: "Tenaga Kependidikan" },
          ],
        },
        {
          name: "status",
          label: "Status akun",
          type: "select",
          from: (r) => r.status,
          options: [
            { value: "ACTIVE", label: "Aktif" },
            { value: "PENDING", label: "Menunggu aktivasi" },
            { value: "INACTIVE", label: "Nonaktif" },
          ],
        },
        { name: "password", label: "Reset kata sandi (opsional)", type: "text", colSpan: 2, hint: "Isi untuk menetapkan kata sandi baru minimal 8 karakter" },
      ],
      transform: (values) => ({
        ...values,
        departmentId: values.departmentId || null,
        password: values.password || undefined,
      }),
    },
  };

  const manageRoles: ActionDef = {
    label: "Atur peran",
    method: "PATCH",
    url: (r) => `/api/v1/users/${r.id}/roles`,
    icon: <ShieldCheck className="size-3.5" />,
    variant: "outline",
    dialog: {
      title: "Atur peran pengguna",
      description: "Satu pengguna dapat memiliki lebih dari satu peran.",
      fields: [
        {
          name: "rolesText",
          label: "Peran",
          type: "text",
          required: true,
          colSpan: 2,
          from: (r) => (r.roles ?? []).join(","),
          hint: roleOptions.map((r) => r.value).join(", "),
        },
      ],
      transform: (values) => ({
        roles: String(values.rolesText ?? "")
          .split(",")
          .map((v: string) => v.trim().toUpperCase())
          .filter(Boolean),
      }),
    },
  };

  const deactivate: ActionDef = {
    label: "Nonaktifkan",
    method: "DELETE",
    url: (r) => `/api/v1/users/${r.id}`,
    icon: <UserX className="size-3.5" />,
    variant: "danger",
    show: (r) => r.status === "ACTIVE",
    confirm: "Nonaktifkan akun ini? Seluruh sesi aktif akan diakhiri.",
  };

  const resetPassword: ActionDef = {
    label: "Reset sandi",
    method: "PATCH",
    url: (r) => `/api/v1/users/${r.id}`,
    icon: <KeyRound className="size-3.5" />,
    variant: "ghost",
    dialog: {
      title: "Reset kata sandi pengguna",
      description: "Pengguna akan diminta mengganti kata sandi pada login berikutnya.",
      fields: [{ name: "password", label: "Kata sandi baru", type: "text", required: true, colSpan: 2, hint: "Minimal 8 karakter" }],
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun mahasiswa, dosen, tenaga kependidikan, administrator, dan pimpinan beserta perannya."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Manajemen Pengguna</span></span>}
      />
      <ResourceTable
        endpoint="/api/v1/users"
        columns={columns}
        create={create}
        actions={[edit, manageRoles, resetPassword, deactivate]}
        searchableKeys={["fullName", "email", "nipNim", "departmentName"]}
        filters={[
          { name: "q", label: "Cari", type: "text", placeholder: "Nama, email, atau NIP/NIM" },
          { name: "status", label: "Status", type: "select", options: [{ value: "ACTIVE", label: "Aktif" }, { value: "PENDING", label: "Menunggu" }, { value: "INACTIVE", label: "Nonaktif" }] },
          { name: "userType", label: "Jenis pengguna", type: "select", options: [{ value: "STUDENT", label: "Mahasiswa" }, { value: "LECTURER", label: "Dosen" }, { value: "STAFF", label: "Tendik" }] },
          { name: "role", label: "Peran", type: "select", options: roleOptions },
          { name: "departmentId", label: "Prodi / unit", type: "select", options: departmentOptions },
        ]}
        pageSize={12}
        emptyTitle="Belum ada pengguna"
        emptyDescription="Tambahkan pengguna atau biarkan mereka mendaftar mandiri bila pendaftaran diaktifkan."
      />
    </div>
  );
}
