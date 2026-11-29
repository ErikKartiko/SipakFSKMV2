"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  LayoutList,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, EmptyState, Input, Select } from "@/components/ui/primitives";
import { Tabs } from "@/components/ui/tabs";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { cn, formatTanggal, formatTanggalPanjang, addDaysToDate, todayInJakarta } from "@/lib/utils";

type CalendarBooking = {
  id: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: string;
  purpose: string | null;
  participantCount: number;
  roomId: string;
  roomName: string;
  roomCode: string;
  buildingName: string;
  requestId: string;
  registrationNumber: string | null;
  requestStatus: string;
  activityName: string | null;
  proposerName: string | null;
};

type Blackout = {
  id: string;
  blackoutDate: string;
  startTime: string;
  endTime: string;
  reason: string;
  roomId: string | null;
};

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function toIso(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
}

function monthMatrix(anchor: string): string[][] {
  const first = parseDate(anchor.slice(0, 7) + "-01");
  const startOffset = (first.getUTCDay() + 6) % 7; // Senin sebagai awal pekan
  const start = new Date(first);
  start.setUTCDate(start.getUTCDate() - startOffset);
  const weeks: string[][] = [];
  for (let w = 0; w < 6; w += 1) {
    const week: string[] = [];
    for (let d = 0; d < 7; d += 1) {
      week.push(toIso(start));
      start.setUTCDate(start.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function CalendarView({
  adminMode = false,
  initialRoomId,
}: {
  adminMode?: boolean;
  initialRoomId?: string;
}) {
  const [view, setView] = useState<"month" | "week" | "list">("month");
  const [anchor, setAnchor] = useState(todayInJakarta());
  const [buildings, setBuildings] = useState<{ id: string; name: string }[]>([]);
  const [rooms, setRooms] = useState<{ id: string; name: string; buildingId: string }[]>([]);
  const [buildingId, setBuildingId] = useState("");
  const [roomId, setRoomId] = useState(initialRoomId ?? "");
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [blackouts, setBlackouts] = useState<Blackout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/public/meta", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.data) return;
        setBuildings(json.data.buildings ?? []);
        setRooms(json.data.rooms ?? []);
      })
      .catch(() => undefined);
  }, []);

  const range = useMemo(() => {
    if (view === "list") return { from: anchor, to: addDaysToDate(anchor, 30) };
    if (view === "week") {
      const start = parseDate(anchor);
      const offset = (start.getUTCDay() + 6) % 7;
      start.setUTCDate(start.getUTCDate() - offset);
      return { from: toIso(start), to: toIso(new Date(start.getTime() + 6 * 864e5)) };
    }
    const weeks = monthMatrix(anchor);
    return { from: weeks[0][0], to: weeks[weeks.length - 1][6] };
  }, [view, anchor]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from: range.from, to: range.to });
      if (roomId) params.set("roomId", roomId);
      if (buildingId) params.set("buildingId", buildingId);
      const res = await fetch(`/api/v1/rooms/calendar?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat kalender");
      const json = (await res.json()) as { data: { bookings: CalendarBooking[]; blackouts: Blackout[] } };
      setBookings(json.data.bookings ?? []);
      setBlackouts(json.data.blackouts ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat kalender");
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to, roomId, buildingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const shift = (direction: number) => {
    if (view === "month") {
      const d = parseDate(anchor);
      d.setUTCMonth(d.getUTCMonth() + direction);
      setAnchor(toIso(d));
    } else if (view === "week") {
      setAnchor(addDaysToDate(anchor, direction * 7));
    } else {
      setAnchor(addDaysToDate(anchor, direction * 30));
    }
  };

  const label =
    view === "month"
      ? formatTanggalPanjang(anchor).split(" ").slice(1).join(" ")
      : view === "week"
        ? `${formatTanggal(range.from)} – ${formatTanggal(range.to)}`
        : `${formatTanggal(range.from)} – ${formatTanggal(range.to)}`;

  const today = todayInJakarta();

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarBooking[]>();
    for (const b of bookings) {
      const key = String(b.bookingDate).slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    for (const [key, list] of map) list.sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
    return map;
  }, [bookings]);

  const blackoutByDate = useMemo(() => {
    const map = new Map<string, Blackout[]>();
    for (const b of blackouts) {
      const key = String(b.blackoutDate).slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    return map;
  }, [blackouts]);

  return (
    <div className="space-y-4">
      <Card>
        <CardBody className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-52">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Gedung</label>
              <Select
                value={buildingId}
                onChange={(e) => {
                  setBuildingId(e.target.value);
                  setRoomId("");
                }}
              >
                <option value="">Semua gedung</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-full sm:w-60">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Ruangan</label>
              <Select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                <option value="">Semua ruangan</option>
                {rooms
                  .filter((r) => !buildingId || r.buildingId === buildingId)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </Select>
            </div>
            <div className="w-full sm:w-44">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Lompat ke tanggal</label>
              <Input type="date" value={anchor} onChange={(e) => setAnchor(e.target.value || today)} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <Button variant="secondary" size="icon" onClick={() => shift(-1)} aria-label="Periode sebelumnya">
                <ChevronLeft className="size-4" />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setAnchor(today)}>
                Hari ini
              </Button>
              <Button variant="secondary" size="icon" onClick={() => shift(1)} aria-label="Periode berikutnya">
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <Button variant="ghost" size="sm" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Segarkan
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          active={view}
          onChange={(key) => setView(key as typeof view)}
          items={[
            { key: "month", label: "Bulanan", icon: <CalendarDays className="size-4" /> },
            { key: "week", label: "Mingguan", icon: <CalendarDays className="size-4" /> },
            { key: "list", label: "Daftar", icon: <LayoutList className="size-4" /> },
          ]}
          className="sm:max-w-md"
        />
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <Badge tone="amber" dot>Menunggu</Badge>
          <Badge tone="green" dot>Disetujui</Badge>
          <Badge tone="red" dot>Diblokir</Badge>
          <span className="font-semibold text-slate-800">{bookings.length} pemesanan pada periode ini</span>
        </div>
      </div>

      {error ? (
        <Alert tone="red" title="Gagal memuat kalender" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      <Card>
        <CardBody className="p-0">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-bold capitalize text-slate-800">{label}</h2>
            {loading ? <Loader2 className="size-4 animate-spin text-brand-600" /> : null}
          </div>

          {view === "list" ? (
            <ListView bookings={bookings} blackouts={blackouts} loading={loading} adminMode={adminMode} />
          ) : (
            <div className="p-3">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>

              <div className={cn("grid grid-cols-7 gap-1", view === "week" ? "mt-1" : "mt-1")}>
                {(view === "week" ? [monthMatrix(anchor)[0]] : monthMatrix(anchor)).flatMap((week) => week).slice(0, view === "week" ? 7 : 42).map((date) => {
                  const items = byDate.get(date) ?? [];
                  const blocked = blackoutByDate.get(date) ?? [];
                  const isToday = date === today;
                  const inMonth = view === "week" || date.slice(0, 7) === anchor.slice(0, 7);
                  const weekend = [0, 6].includes(parseDate(date).getUTCDay());

                  return (
                    <div
                      key={date}
                      className={cn(
                        "min-h-[104px] rounded-lg border p-1.5 transition sm:min-h-[120px]",
                        inMonth ? "bg-white" : "bg-slate-50/70",
                        isToday ? "border-brand-500 ring-1 ring-brand-500/30" : "border-slate-200",
                        weekend && "bg-amber-50/40",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={cn("text-xs font-bold", isToday ? "text-brand-700" : "text-slate-600")}>
                          {Number(date.slice(8, 10))}
                        </span>
                        {items.length > 0 ? (
                          <span className="rounded-full bg-brand-100 px-1.5 text-[10px] font-bold text-brand-800">
                            {items.length}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1 space-y-1">
                        {blocked.slice(0, 1).map((b) => (
                          <p key={b.id} className="truncate rounded bg-rose-50 px-1 py-0.5 text-[10px] font-semibold text-rose-700">
                            {b.reason}
                          </p>
                        ))}
                        {items.slice(0, view === "week" ? 6 : 3).map((b) => (
                          <Link
                            key={b.id}
                            href={adminMode ? `/admin/requests/${b.requestId}` : `/requests/${b.requestId}`}
                            className={cn(
                              "block truncate rounded px-1 py-0.5 text-[10px] font-semibold transition hover:opacity-80",
                              b.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-800",
                            )}
                            title={`${b.roomName} ${String(b.startTime).slice(0, 5)}–${String(b.endTime).slice(0, 5)} · ${b.activityName ?? b.purpose ?? ""}`}
                          >
                            {String(b.startTime).slice(0, 5)} {b.roomName}
                          </Link>
                        ))}
                        {items.length > 3 && view === "month" ? (
                          <p className="px-1 text-[10px] font-semibold text-slate-400">+{items.length - 3} lainnya</p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function ListView({
  bookings,
  blackouts,
  loading,
  adminMode,
}: {
  bookings: CalendarBooking[];
  blackouts: Blackout[];
  loading: boolean;
  adminMode: boolean;
}) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-slate-500">
        <Loader2 className="size-4 animate-spin" /> Memuat daftar peminjaman…
      </div>
    );
  }
  if (bookings.length === 0 && blackouts.length === 0) {
    return (
      <EmptyState
        icon={<DoorOpen className="size-6" />}
        title="Tidak ada peminjaman pada periode ini"
        description="Ubah filter atau periode untuk melihat jadwal ruangan lainnya."
      />
    );
  }

  const sorted = [...bookings].sort((a, b) =>
    `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`),
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <th className="px-4 py-2.5">Tanggal</th>
            <th className="px-4 py-2.5">Waktu</th>
            <th className="px-4 py-2.5">Ruangan</th>
            <th className="px-4 py-2.5">Kegiatan / Tujuan</th>
            <th className="px-4 py-2.5">Peminjam</th>
            <th className="px-4 py-2.5">No. Pengajuan</th>
            <th className="px-4 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody>
          {blackouts.map((b) => (
            <tr key={`blackout-${b.id}`} className="border-b border-slate-100 bg-rose-50/40">
              <td className="px-4 py-2.5 font-semibold text-slate-700">{formatTanggal(b.blackoutDate)}</td>
              <td className="px-4 py-2.5 text-xs">
                {String(b.startTime).slice(0, 5)}–{String(b.endTime).slice(0, 5)}
              </td>
              <td className="px-4 py-2.5 text-xs">{b.roomId ? "Ruangan tertentu" : "Seluruh ruangan"}</td>
              <td className="px-4 py-2.5 text-xs font-semibold text-rose-700" colSpan={4}>
                Diblokir: {b.reason}
              </td>
            </tr>
          ))}
          {sorted.map((b) => (
            <tr key={b.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
              <td className="px-4 py-2.5 font-semibold text-slate-700">{formatTanggal(b.bookingDate)}</td>
              <td className="px-4 py-2.5 text-xs">
                {String(b.startTime).slice(0, 5)}–{String(b.endTime).slice(0, 5)}
              </td>
              <td className="px-4 py-2.5 text-xs">
                <Link href={`/rooms/${b.roomId}`} className="font-semibold text-brand-700 hover:underline">
                  {b.roomName}
                </Link>
                <span className="block text-slate-500">{b.buildingName}</span>
              </td>
              <td className="px-4 py-2.5 text-xs">{b.activityName ?? b.purpose ?? "-"}</td>
              <td className="px-4 py-2.5 text-xs">{adminMode ? (b.proposerName ?? "-") : "-"}</td>
              <td className="px-4 py-2.5 text-xs">
                <Link
                  href={adminMode ? `/admin/requests/${b.requestId}` : `/requests/${b.requestId}`}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  {b.registrationNumber ?? "Draft"}
                </Link>
              </td>
              <td className="px-4 py-2.5">
                <BookingStatusBadge status={b.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
