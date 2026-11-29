"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CalendarX2, DoorOpen } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { Badge, Button, Card, CardBody } from "@/components/ui/primitives";
import { ResourceTable, type ActionDef, type ResourceColumn } from "@/components/admin/resource-table";
import { RoomStatusBadge, RoomTypeBadge } from "@/components/ui/status-badge";
import { ROOM_TYPES } from "@/lib/constants";
import { formatAngka, formatTanggal } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

const FACILITY_OPTIONS = [
  "Proyektor",
  "AC",
  "Papan Tulis",
  "Sound System",
  "WiFi",
  "PC / Komputer",
  "Mikrofon",
  "Kursi Rapat",
  "Video Conference",
  "Panggung",
  "Peredam Suara",
];

export function FacilitiesManager({ initialTab = "rooms" }: { initialTab?: "rooms" | "buildings" | "blackouts" }) {
  const [tab, setTab] = useState<string>(initialTab);
  const [buildings, setBuildings] = useState<{ id: string; name: string; code: string }[]>([]);
  const [rooms, setRooms] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    fetch("/api/v1/public/meta", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.data) return;
        setBuildings(json.data.buildings ?? []);
        setRooms(json.data.rooms ?? []);
      })
      .catch(() => undefined);
  }, [tab]);

  const buildingOptions = buildings.map((b) => ({ value: b.id, label: b.name }));
  const roomOptions = rooms.map((r) => ({ value: r.id, label: r.name }));

  const buildingColumns: ResourceColumn[] = [
    { key: "code", header: "Kode", sortable: true, render: (r) => <span className="font-semibold text-slate-800">{r.code}</span> },
    { key: "name", header: "Nama gedung", sortable: true },
    { key: "address", header: "Alamat", hideOnMobile: true },
    { key: "roomCount", header: "Ruangan", align: "center", render: (r) => <Badge tone="blue">{formatAngka(r.roomCount)}</Badge> },
    { key: "sortOrder", header: "Urutan", align: "center", hideOnMobile: true },
    { key: "status", header: "Status", render: (r) => (r.status === "ACTIVE" ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Nonaktif</Badge>) },
  ];

  const buildingCreate: ActionDef = {
    label: "Tambah gedung",
    url: "/api/v1/buildings",
    dialog: {
      title: "Tambah gedung baru",
      description: "Gedung dapat ditambahkan tanpa mengubah source code aplikasi.",
      fields: [
        { name: "code", label: "Kode gedung", type: "text", required: true, hint: "Contoh: GL, GB, GC" },
        { name: "name", label: "Nama gedung", type: "text", required: true, colSpan: 2 },
        { name: "address", label: "Alamat", type: "text", colSpan: 2 },
        { name: "description", label: "Deskripsi", type: "textarea", colSpan: 2 },
        { name: "sortOrder", label: "Urutan tampilan", type: "number", defaultValue: 0 },
        { name: "status", label: "Status", type: "select", defaultValue: "ACTIVE", options: [{ value: "ACTIVE", label: "Aktif" }, { value: "INACTIVE", label: "Nonaktif" }] },
      ],
    },
  };

  const buildingEdit: ActionDef = {
    label: "Ubah",
    method: "PUT",
    url: (r) => `/api/v1/buildings/${r.id}`,
    variant: "secondary",
    dialog: {
      title: "Ubah data gedung",
      fields: [
        { name: "code", label: "Kode gedung", type: "text", required: true, from: (r) => r.code },
        { name: "name", label: "Nama gedung", type: "text", required: true, from: (r) => r.name, colSpan: 2 },
        { name: "address", label: "Alamat", type: "text", from: (r) => r.address ?? "", colSpan: 2 },
        { name: "description", label: "Deskripsi", type: "textarea", from: (r) => r.description ?? "", colSpan: 2 },
        { name: "sortOrder", label: "Urutan tampilan", type: "number", from: (r) => r.sortOrder ?? 0 },
        { name: "status", label: "Status", type: "select", from: (r) => r.status, options: [{ value: "ACTIVE", label: "Aktif" }, { value: "INACTIVE", label: "Nonaktif" }] },
      ],
    },
  };

  const buildingDelete: ActionDef = {
    label: "Hapus",
    method: "DELETE",
    url: (r) => `/api/v1/buildings/${r.id}`,
    variant: "danger",
    confirm: "Hapus gedung ini? Gedung yang masih memiliki ruangan tidak dapat dihapus.",
  };

  const roomColumns: ResourceColumn[] = [
    {
      key: "name",
      header: "Ruangan",
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <Link href={`/rooms/${r.id}`} className="font-semibold text-brand-700 hover:underline">
            {r.name}
          </Link>
          <p className="truncate text-xs text-slate-500">
            {r.code} · {r.buildingName} · Lt. {r.floor}
          </p>
        </div>
      ),
    },
    { key: "roomType", header: "Jenis", render: (r) => <RoomTypeBadge type={r.roomType} /> },
    { key: "capacity", header: "Kapasitas", align: "right", sortable: true, render: (r) => `${formatAngka(r.capacity)} orang` },
    { key: "facilities", header: "Fasilitas", hideOnMobile: true, render: (r) => <span className="text-xs text-slate-600">{(r.facilities ?? []).slice(0, 4).join(", ")}{(r.facilities ?? []).length > 4 ? "…" : ""}</span> },
    {
      key: "operationalStart",
      header: "Jam operasional",
      hideOnMobile: true,
      render: (r) => <span className="text-xs">{String(r.operationalStart).slice(0, 5)}–{String(r.operationalEnd).slice(0, 5)}</span>,
    },
    { key: "minLeadTimeDays", header: "Lead time", align: "center", render: (r) => `${r.minLeadTimeDays} hari` },
    { key: "requiresLabApproval", header: "Izin lab", align: "center", render: (r) => (r.requiresLabApproval ? <Badge tone="amber">Wajib</Badge> : <span className="text-xs text-slate-400">-</span>) },
    { key: "status", header: "Status", render: (r) => <RoomStatusBadge status={r.status} /> },
  ];

  const roomFields = (mode: "create" | "edit") => [
    ...(mode === "edit" ? [] : []),
    { name: "buildingId", label: "Gedung", type: "select" as const, required: true, options: buildingOptions, from: (r: any) => r.buildingId },
    { name: "code", label: "Kode ruangan", type: "text" as const, required: true, from: (r: any) => r.code, hint: "Contoh: GB-AUDITORIUM" },
    { name: "name", label: "Nama ruangan", type: "text" as const, required: true, colSpan: 2 as const, from: (r: any) => r.name },
    { name: "floor", label: "Lantai", type: "number" as const, defaultValue: 1, from: (r: any) => r.floor },
    { name: "capacity", label: "Kapasitas (orang)", type: "number" as const, required: true, defaultValue: 0, from: (r: any) => r.capacity },
    {
      name: "roomType",
      label: "Jenis ruangan",
      type: "select" as const,
      defaultValue: "OTHER",
      from: (r: any) => r.roomType,
      options: ROOM_TYPES.map((t) => ({ value: t.code, label: t.label })),
    },
    {
      name: "status",
      label: "Status",
      type: "select" as const,
      defaultValue: "ACTIVE",
      from: (r: any) => r.status,
      options: [
        { value: "ACTIVE", label: "Aktif" },
        { value: "INACTIVE", label: "Nonaktif" },
        { value: "MAINTENANCE", label: "Pemeliharaan" },
      ],
    },
    {
      name: "facilitiesText",
      label: "Fasilitas",
      type: "text" as const,
      colSpan: 2 as const,
      hint: `Pisahkan dengan koma. Pilihan umum: ${FACILITY_OPTIONS.slice(0, 6).join(", ")}`,
      from: (r: any) => (r.facilities ?? []).join(", "),
    },
    { name: "operationalStart", label: "Jam buka (HH:mm)", type: "text" as const, defaultValue: "07:00", from: (r: any) => String(r.operationalStart ?? "07:00").slice(0, 5) },
    { name: "operationalEnd", label: "Jam tutup (HH:mm)", type: "text" as const, defaultValue: "21:00", from: (r: any) => String(r.operationalEnd ?? "21:00").slice(0, 5) },
    { name: "minLeadTimeDays", label: "Minimal lead time (hari kerja)", type: "number" as const, defaultValue: 1, from: (r: any) => r.minLeadTimeDays },
    { name: "maxBookingHours", label: "Maks. durasi pinjam (jam)", type: "number" as const, from: (r: any) => r.maxBookingHours ?? "" },
    { name: "requiresLabApproval", label: "Wajib izin kepala laboratorium", type: "checkbox" as const, from: (r: any) => Boolean(r.requiresLabApproval) },
    {
      name: "allowedUserTypesText",
      label: "Pembatasan pengguna",
      type: "text" as const,
      colSpan: 2 as const,
      hint: "Kosongkan untuk semua. Contoh: LECTURER,STAFF",
      from: (r: any) => (r.allowedUserTypes ?? []).join(","),
    },
    { name: "description", label: "Deskripsi / aturan khusus", type: "textarea" as const, colSpan: 2 as const, from: (r: any) => r.description ?? "" },
  ];

  const transformRoom = (values: Record<string, any>) => ({
    ...values,
    facilities: String(values.facilitiesText ?? "")
      .split(",")
      .map((v: string) => v.trim())
      .filter(Boolean),
    allowedUserTypes: String(values.allowedUserTypesText ?? "")
      .split(",")
      .map((v: string) => v.trim().toUpperCase())
      .filter(Boolean),
    maxBookingHours: values.maxBookingHours === "" || values.maxBookingHours === null ? null : Number(values.maxBookingHours),
    floor: Number(values.floor ?? 1),
    capacity: Number(values.capacity ?? 0),
    minLeadTimeDays: Number(values.minLeadTimeDays ?? 1),
  });

  const roomCreate: ActionDef = {
    label: "Tambah ruangan",
    url: "/api/v1/rooms",
    dialog: { title: "Tambah ruangan baru", description: "Ruangan baru langsung dapat dipinjam setelah berstatus Aktif.", fields: roomFields("create"), transform: transformRoom },
  };
  const roomEdit: ActionDef = {
    label: "Ubah",
    method: "PUT",
    url: (r) => `/api/v1/rooms/${r.id}`,
    dialog: { title: "Ubah data ruangan", fields: roomFields("edit"), transform: transformRoom },
  };
  const roomDeactivate: ActionDef = {
    label: "Nonaktifkan",
    method: "DELETE",
    url: (r) => `/api/v1/rooms/${r.id}`,
    variant: "danger",
    show: (r) => r.status === "ACTIVE",
    confirm: "Nonaktifkan ruangan ini? Riwayat peminjaman tetap tersimpan.",
  };

  const blackoutColumns: ResourceColumn[] = [
    { key: "blackoutDate", header: "Tanggal", sortable: true, render: (r) => formatTanggal(r.blackoutDate) },
    { key: "startTime", header: "Waktu", render: (r) => `${String(r.startTime).slice(0, 5)}–${String(r.endTime).slice(0, 5)}` },
    { key: "roomName", header: "Ruangan", render: (r) => r.roomName ?? <Badge tone="red">Seluruh ruangan</Badge> },
    { key: "reason", header: "Alasan pemblokiran" },
  ];

  const blackoutCreate: ActionDef = {
    label: "Blokir jadwal",
    url: "/api/v1/rooms/blackouts",
    dialog: {
      title: "Blokir jadwal pemeliharaan / agenda fakultas",
      description: "Ruangan yang diblokir tidak dapat dipesan pada rentang waktu tersebut.",
      fields: [
        { name: "roomId", label: "Ruangan", type: "select", options: [{ value: "", label: "Seluruh ruangan" }, ...roomOptions], hint: "Kosongkan untuk memblokir semua ruangan" },
        { name: "blackoutDate", label: "Tanggal", type: "date", required: true },
        { name: "startTime", label: "Jam mulai (HH:mm)", type: "text", defaultValue: "00:00" },
        { name: "endTime", label: "Jam selesai (HH:mm)", type: "text", defaultValue: "23:59" },
        { name: "reason", label: "Alasan", type: "textarea", required: true, colSpan: 2 },
      ],
      transform: (values) => ({ ...values, roomId: values.roomId || null }),
    },
  };

  const blackoutDelete: ActionDef = {
    label: "Hapus",
    method: "DELETE",
    url: "/api/v1/rooms/blackouts",
    body: (r) => ({ id: r.id }),
    variant: "danger",
    confirm: "Hapus jadwal pemblokiran ini?",
  };

  return (
    <div className="space-y-5">
      <Tabs
        active={tab}
        onChange={setTab}
        items={[
          { key: "rooms", label: "Master Ruangan", icon: <DoorOpen className="size-4" /> },
          { key: "buildings", label: "Master Gedung", icon: <Building2 className="size-4" /> },
          { key: "blackouts", label: "Jadwal Pemblokiran", icon: <CalendarX2 className="size-4" /> },
        ]}
      />

      {tab === "rooms" ? (
        <ResourceTable
          endpoint="/api/v1/rooms"
          columns={roomColumns}
          create={roomCreate}
          actions={[roomEdit, roomDeactivate]}
          searchableKeys={["name", "code", "buildingName"]}
          filters={[
            { name: "buildingId", label: "Gedung", type: "select", options: buildingOptions },
            { name: "roomType", label: "Jenis ruangan", type: "select", options: ROOM_TYPES.map((t) => ({ value: t.code, label: t.label })) },
            { name: "status", label: "Status", type: "select", options: [{ value: "ACTIVE", label: "Aktif" }, { value: "INACTIVE", label: "Nonaktif" }, { value: "MAINTENANCE", label: "Pemeliharaan" }] },
            { name: "minCapacity", label: "Kapasitas minimal", type: "number" },
          ]}
          pageSize={10}
          emptyTitle="Belum ada ruangan"
          emptyDescription="Tambahkan ruangan agar dapat dipinjam melalui SIPAK."
        />
      ) : null}

      {tab === "buildings" ? (
        <ResourceTable
          endpoint="/api/v1/buildings"
          columns={buildingColumns}
          create={buildingCreate}
          actions={[buildingEdit, buildingDelete]}
          searchableKeys={["name", "code", "address"]}
          pageSize={10}
          emptyTitle="Belum ada gedung"
          emptyDescription="Tambahkan gedung untuk mengelompokkan ruangan."
        />
      ) : null}

      {tab === "blackouts" ? (
        <ResourceTable
          endpoint="/api/v1/rooms/blackouts"
          columns={blackoutColumns}
          create={blackoutCreate}
          actions={[blackoutDelete]}
          searchableKeys={["reason", "roomName"]}
          pageSize={10}
          emptyTitle="Tidak ada jadwal diblokir"
          emptyDescription="Tambahkan pemblokiran untuk pemeliharaan atau agenda fakultas."
        />
      ) : null}

      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <p>
            Aturan peminjaman (jam operasional, lead time, kapasitas, izin laboratorium, pembatasan pengguna) diperiksa
            otomatis saat pengajuan dikirim dan saat admin melakukan verifikasi.
          </p>
          <Link href="/admin/calendar">
            <Button variant="secondary" size="sm">
              Buka kalender semua ruangan
            </Button>
          </Link>
        </CardBody>
      </Card>
    </div>
  );
}
