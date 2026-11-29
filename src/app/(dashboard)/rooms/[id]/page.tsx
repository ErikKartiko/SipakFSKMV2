import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarClock, Clock, DoorOpen, MapPin, ShieldAlert, Users } from "lucide-react";
import { getRoomCalendar, getRoomDetail } from "@/services/rooms.service";
import { getCurrentUser } from "@/lib/auth/session";
import { Badge, Button, Card, CardBody, CardHeader, DetailGrid, EmptyState, KeyValue, PageHeader } from "@/components/ui/primitives";
import { BookingStatusBadge, RoomStatusBadge, RoomTypeBadge } from "@/components/ui/status-badge";
import { ROOM_TYPES } from "@/lib/constants";
import { addDaysToDate, formatAngka, formatJam, formatTanggal, todayInJakarta } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RoomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { id } = await params;

  let room;
  try {
    room = await getRoomDetail(id);
  } catch {
    notFound();
  }

  const today = todayInJakarta();
  const { bookings, blackouts } = await getRoomCalendar({
    from: today,
    to: addDaysToDate(today, 60),
    roomId: id,
  });

  const r = room.room;

  return (
    <div className="space-y-5">
      <Link href="/rooms" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="size-4" />
        Kembali ke daftar ruangan
      </Link>

      <PageHeader
        title={r.name}
        description={`${room.building.name} · Lantai ${r.floor} · Kode ${r.code}`}
        actions={
          <>
            <Link href={`/calendar?roomId=${r.id}`}>
              <Button variant="secondary">
                <CalendarClock className="size-4" />
                Lihat kalender
              </Button>
            </Link>
            <Link href="/requests/new">
              <Button disabled={r.status !== "ACTIVE"}>
                <DoorOpen className="size-4" />
                Ajukan peminjaman
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Informasi Ruangan" />
          <CardBody>
            <DetailGrid cols={2}>
              <KeyValue label="Gedung" value={room.building.name} />
              <KeyValue label="Lantai" value={`Lantai ${r.floor}`} />
              <KeyValue
                label="Jenis ruangan"
                value={ROOM_TYPES.find((t) => t.code === r.roomType)?.label ?? r.roomType}
              />
              <KeyValue label="Kapasitas" value={`${formatAngka(r.capacity)} orang`} />
              <KeyValue label="Jam operasional" value={`${String(r.operationalStart).slice(0, 5)}–${String(r.operationalEnd).slice(0, 5)} WIB`} />
              <KeyValue label="Minimal lead time" value={`${r.minLeadTimeDays} hari kerja`} />
              <KeyValue label="Maksimum durasi" value={r.maxBookingHours ? `${r.maxBookingHours} jam per pemesanan` : "Tidak dibatasi"} />
              <KeyValue
                label="Persetujuan kepala laboratorium"
                value={r.requiresLabApproval ? "Wajib" : "Tidak diperlukan"}
              />
              <KeyValue
                label="Pembatasan pengguna"
                value={r.allowedUserTypes?.length ? r.allowedUserTypes.join(", ") : "Semua pengguna fakultas"}
              />
              <KeyValue label="Status" value={<RoomStatusBadge status={r.status} />} />
            </DetailGrid>

            {r.description ? (
              <p className="mt-4 text-sm leading-relaxed text-slate-600">{r.description}</p>
            ) : null}

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fasilitas</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {r.facilities?.length ? (
                  r.facilities.map((f) => (
                    <Badge key={f} tone="slate">
                      {f}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-slate-500">Data fasilitas belum dilengkapi.</span>
                )}
              </div>
            </div>

            {r.requiresLabApproval || r.allowedUserTypes?.length ? (
              <div className="mt-5">
                <Badge tone="amber">
                  <ShieldAlert className="mr-1 size-3.5" />
                  Aturan khusus berlaku untuk ruangan ini
                </Badge>
              </div>
            ) : null}
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Ringkasan 60 hari" description={`${bookings.length} pemesanan terjadwal`} />
            <CardBody className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-brand-50 p-3">
                  <p className="text-xs text-brand-800">Menunggu verifikasi</p>
                  <p className="text-xl font-bold text-brand-900">
                    {bookings.filter((b) => b.status === "PENDING").length}
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-50 p-3">
                  <p className="text-xs text-emerald-800">Disetujui</p>
                  <p className="text-xl font-bold text-emerald-900">
                    {bookings.filter((b) => b.status === "APPROVED").length}
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <MapPin className="size-3.5 text-slate-500" />
                  {room.building.address ?? "Alamat gedung belum dilengkapi"}
                </p>
                <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <Building2 className="size-3.5" />
                  {room.building.description ?? room.building.name}
                </p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Jadwal diblokir" description="Pemeliharaan atau agenda fakultas" />
            <CardBody className="p-0">
              {blackouts.length === 0 ? (
                <EmptyState icon={<Clock className="size-6" />} title="Tidak ada pemblokiran" description="Ruangan dapat dipinjam sesuai jam operasional." className="py-8" />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {blackouts.slice(0, 6).map((b) => (
                    <li key={b.id} className="px-5 py-3">
                      <p className="text-sm font-semibold text-rose-700">{b.reason}</p>
                      <p className="text-xs text-slate-500">
                        {formatTanggal(b.blackoutDate)} · {formatJam(b.startTime)}–{formatJam(b.endTime)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="Peminjaman mendatang" description="Riwayat 60 hari ke depan untuk ruangan ini" />
        <CardBody className="p-0">
          {bookings.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="Belum ada peminjaman"
              description="Ruangan ini tersedia. Ajukan peminjaman melalui formulir pengajuan."
              action={
                <Link href="/requests/new">
                  <Button size="sm">Ajukan sekarang</Button>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {bookings.slice(0, 20).map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {b.activityName ?? b.purpose ?? "Peminjaman ruangan"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {formatTanggal(b.bookingDate)} · {formatJam(b.startTime)}–{formatJam(b.endTime)} WIB ·{" "}
                      {formatAngka(b.participantCount)} peserta
                      {b.registrationNumber ? ` · ${b.registrationNumber}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookingStatusBadge status={b.status} />
                    <Link href={`/requests/${b.requestId}`}>
                      <Button size="sm" variant="ghost">
                        Detail
                      </Button>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
