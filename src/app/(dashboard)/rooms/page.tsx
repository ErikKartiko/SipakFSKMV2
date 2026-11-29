"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, DoorOpen, Loader2, MapPin, RefreshCw, Search, Users, XCircle } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";
import { RoomStatusBadge, RoomTypeBadge } from "@/components/ui/status-badge";
import { ROOM_TYPES } from "@/lib/constants";
import { formatAngka, formatTanggal } from "@/lib/utils";
import { todayInJakarta } from "@/lib/utils";

type RoomRow = {
  id: string;
  code: string;
  name: string;
  floor: number;
  capacity: number;
  roomType: string;
  facilities: string[];
  status: string;
  operationalStart: string;
  operationalEnd: string;
  requiresLabApproval: boolean;
  buildingId: string;
  buildingName: string;
  description: string | null;
};

type Availability = {
  slots: { start: string; end: string; label: string; status: string }[];
  freeRanges: { start: string; end: string }[];
  utilization: number;
};

export default function RoomsPage() {
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [buildings, setBuildings] = useState<{ id: string; name: string }[]>([]);
  const [availability, setAvailability] = useState<Record<string, Availability>>({});
  const [date, setDate] = useState(todayInJakarta());
  const [buildingId, setBuildingId] = useState("");
  const [roomType, setRoomType] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (buildingId) params.set("buildingId", buildingId);
      if (roomType) params.set("roomType", roomType);
      if (minCapacity) params.set("minCapacity", minCapacity);
      if (q) params.set("q", q);

      const [roomsRes, metaRes, availRes] = await Promise.all([
        fetch(`/api/v1/rooms?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/v1/public/meta", { cache: "no-store" }),
        fetch(
          `/api/v1/rooms/availability?date=${date}${buildingId ? `&buildingId=${buildingId}` : ""}`,
          { cache: "no-store" },
        ),
      ]);

      if (!roomsRes.ok) throw new Error("Gagal memuat data ruangan");
      const roomsJson = (await roomsRes.json()) as { data: { items: RoomRow[] } };
      const metaJson = (await metaRes.json().catch(() => null)) as { data?: { buildings: { id: string; name: string }[] } } | null;
      const availJson = (await availRes.json().catch(() => null)) as {
        data?: { items: (Availability & { id: string })[] };
      } | null;

      setRooms(roomsJson.data.items ?? []);
      setBuildings(metaJson?.data?.buildings ?? []);
      const map: Record<string, Availability> = {};
      for (const item of availJson?.data?.items ?? []) {
        map[item.id] = { slots: item.slots, freeRanges: item.freeRanges, utilization: item.utilization };
      }
      setAvailability(map);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [buildingId, roomType, minCapacity, q, date]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daftar Ruangan Fakultas"
        description="Seluruh ruangan FASILKOM UNEJ beserta kapasitas, fasilitas, jam operasional, dan ketersediaan pada tanggal pilihan."
        breadcrumb={
          <span>
            Dashboard <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Daftar Ruangan</span>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Segarkan
            </Button>
            <Link href="/calendar">
              <Button>
                <DoorOpen className="size-4" />
                Kalender Ketersediaan
              </Button>
            </Link>
          </>
        }
      />

      <Card>
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Cari ruangan</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama atau kode ruangan" className="pl-9" />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Gedung</label>
            <Select value={buildingId} onChange={(e) => setBuildingId(e.target.value)}>
              <option value="">Semua gedung</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis ruangan</label>
            <Select value={roomType} onChange={(e) => setRoomType(e.target.value)}>
              <option value="">Semua jenis</option>
              {ROOM_TYPES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Kapasitas minimal</label>
            <Input type="number" min={0} value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)} placeholder="mis. 30" />
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Periksa ketersediaan pada tanggal
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" value={date} min={todayInJakarta()} onChange={(e) => setDate(e.target.value)} className="w-full sm:w-52" />
              <span className="text-xs text-slate-500">{formatTanggal(date)} (WIB)</span>
            </div>
          </div>
        </CardBody>
      </Card>

      {error ? (
        <Alert tone="red" title="Gagal memuat data" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Memuat data ruangan…
        </div>
      ) : rooms.length === 0 ? (
        <Card>
          <EmptyState
            icon={<DoorOpen className="size-6" />}
            title="Tidak ada ruangan yang cocok"
            description="Coba ubah kata kunci atau filter yang digunakan."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQ("");
                  setBuildingId("");
                  setRoomType("");
                  setMinCapacity("");
                }}
              >
                Reset filter
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => {
            const avail = availability[room.id];
            const full = avail ? avail.freeRanges.length === 0 : false;
            return (
              <Card key={room.id} className="flex flex-col">
                <CardBody className="flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/rooms/${room.id}`} className="text-base font-bold text-slate-900 hover:text-brand-700">
                        {room.name}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <Building2 className="size-3.5" />
                        {room.buildingName} · Lt. {room.floor} · {room.code}
                      </p>
                    </div>
                    <RoomStatusBadge status={room.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <RoomTypeBadge type={room.roomType} />
                    <Badge tone="blue">
                      <Users className="mr-1 size-3" />
                      {formatAngka(room.capacity)} orang
                    </Badge>
                    <Badge tone="slate">
                      <MapPin className="mr-1 size-3" />
                      {String(room.operationalStart).slice(0, 5)}–{String(room.operationalEnd).slice(0, 5)}
                    </Badge>
                    {room.requiresLabApproval ? <Badge tone="amber">Izin kepala lab</Badge> : null}
                  </div>

                  {room.facilities?.length ? (
                    <p className="mt-3 line-clamp-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Fasilitas:</span> {room.facilities.join(", ")}
                    </p>
                  ) : null}

                  {avail ? (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">Ketersediaan {formatTanggal(date)}</span>
                        <span className="text-slate-500">{avail.utilization}% terpakai</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${Math.min(100, avail.utilization)}%` }}
                        />
                      </div>
                      {avail.slots.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {avail.slots.map((s, i) => (
                            <span
                              key={`${s.start}-${i}`}
                              className={
                                s.status === "BLOCKED"
                                  ? "rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700"
                                  : "rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                              }
                            >
                              {s.start}–{s.end}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <p className={full ? "mt-2 text-[11px] font-semibold text-rose-600" : "mt-2 text-[11px] font-semibold text-emerald-700"}>
                        {full
                          ? "Penuh pada tanggal ini"
                          : `Tersedia: ${avail.freeRanges.map((r) => `${r.start}–${r.end}`).join(", ")}`}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-auto flex gap-2 pt-4">
                    <Link href={`/rooms/${room.id}`} className="flex-1">
                      <Button variant="secondary" size="sm" className="w-full">
                        Detail Ruangan
                      </Button>
                    </Link>
                    <Link href={`/requests/new`} className="flex-1">
                      <Button size="sm" className="w-full" disabled={room.status !== "ACTIVE"}>
                        Ajukan Pinjam
                      </Button>
                    </Link>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
