import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  DoorOpen,
  FileEdit,
  Inbox,
  ListChecks,
  PlusCircle,
  XCircle,
} from "lucide-react";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { getUserDashboardStats, getAdminDashboardStats } from "@/services/stats.service";
import { upcomingRequests } from "@/services/requests.service";
import { db } from "@/db";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { internalTasks, notifications, requests, roomBookings, rooms, buildings } from "@/db/schema";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { RequestStatusBadge, RequestTypeBadge, TaskStatusBadge } from "@/components/ui/status-badge";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";
import { formatAngka, formatJam, formatTanggal, formatTanggalWaktu, relativeTime, todayInJakarta } from "@/lib/utils";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = (await getCurrentUser())!;
  const admin = isAdminRole(user);
  const today = todayInJakarta();

  type DashboardStats = Awaited<ReturnType<typeof getAdminDashboardStats>> &
    Partial<Awaited<ReturnType<typeof getUserDashboardStats>>>;
  const stats = (admin ? await getAdminDashboardStats() : await getUserDashboardStats(user.id)) as DashboardStats;
  const [upcoming, notifs, bookings, tasks, recent] = await Promise.all([
    upcomingRequests(admin ? undefined : user.id, 6),
    db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(6),
    db
      .select({
        id: roomBookings.id,
        bookingDate: roomBookings.bookingDate,
        startTime: roomBookings.startTime,
        endTime: roomBookings.endTime,
        status: roomBookings.status,
        roomName: rooms.name,
        buildingName: buildings.name,
        requestId: requests.id,
        registrationNumber: requests.registrationNumber,
      })
      .from(roomBookings)
      .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
      .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
      .innerJoin(requests, eq(requests.id, roomBookings.requestId))
      .where(
        admin
          ? and(gte(roomBookings.bookingDate, today), eq(roomBookings.status, "PENDING"))
          : and(eq(requests.userId, user.id), gte(roomBookings.bookingDate, today)),
      )
      .orderBy(asc(roomBookings.bookingDate))
      .limit(6),
    db
      .select()
      .from(internalTasks)
      .where(
        admin
          ? gte(internalTasks.createdAt, new Date(Date.now() - 30 * 864e5))
          : eq(internalTasks.assigneeId, user.id),
      )
      .orderBy(desc(internalTasks.createdAt))
      .limit(5),
    db
      .select()
      .from(requests)
      .where(admin ? undefined : eq(requests.userId, user.id))
      .orderBy(desc(requests.updatedAt))
      .limit(6),
  ]);

  const greeting = (() => {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit" }).format(new Date()));
    if (hour < 11) return "Selamat pagi";
    if (hour < 15) return "Selamat siang";
    if (hour < 19) return "Selamat sore";
    return "Selamat malam";
  })();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting}, ${user.fullName.split(" ")[0]}`}
        description={
          admin
            ? "Ringkasan pengajuan, verifikasi, peminjaman ruangan, dan penugasan yang memerlukan tindak lanjut."
            : "Pantau status pengajuan kegiatan, jadwal peminjaman ruangan, dan notifikasi terbaru Anda."
        }
        actions={
          <>
            <Link href="/calendar">
              <Button variant="secondary">
                <CalendarClock className="size-4" />
                Kalender Ruangan
              </Button>
            </Link>
            <Link href="/requests/new">
              <Button>
                <PlusCircle className="size-4" />
                BUAT PENGAJUAN BARU
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {admin ? (
          <>
            <StatCard label="Total Pengajuan" value={formatAngka(stats.totalRequests)} icon={<ClipboardList className="size-5" />} href="/admin/requests" />
            <StatCard label="Menunggu Verifikasi" value={formatAngka(stats.waitingVerification)} tone="amber" icon={<Clock className="size-5" />} hint={`Anggaran: ${formatAngka(stats.waitingBudget)} · Ruangan: ${formatAngka(stats.waitingRoom)}`} href="/admin/requests?status=SUBMITTED" />
            <StatCard label="Perlu Revisi" value={formatAngka(stats.revision)} tone="violet" icon={<FileEdit className="size-5" />} href="/admin/requests?status=REVISION_REQUIRED" />
            <StatCard label="Disetujui" value={formatAngka(stats.approved)} tone="green" icon={<CheckCircle2 className="size-5" />} href="/admin/requests?status=APPROVED" />
            <StatCard label="Selesai / Ditutup" value={formatAngka(stats.completed)} tone="cyan" icon={<CheckCircle2 className="size-5" />} href="/admin/requests?status=CLOSED" />
            <StatCard label="Pemesanan Menunggu" value={formatAngka(stats.pendingBookings)} tone="amber" icon={<DoorOpen className="size-5" />} href="/admin/calendar" />
            <StatCard label="Tugas Internal Terbuka" value={formatAngka(stats.openTasks)} tone="blue" icon={<ListChecks className="size-5" />} href="/admin/tasks" />
            <StatCard label="Ditolak" value={formatAngka(stats.rejected)} tone="red" icon={<XCircle className="size-5" />} href="/admin/requests?status=REJECTED" />
          </>
        ) : (
          <>
            <StatCard label="Total Pengajuan" value={formatAngka(stats.total)} icon={<ClipboardList className="size-5" />} href="/requests" />
            <StatCard label="Menunggu Verifikasi" value={formatAngka(stats.pending)} tone="amber" icon={<Clock className="size-5" />} hint={`Draft: ${formatAngka(stats.drafts)}`} href="/requests?status=SUBMITTED" />
            <StatCard label="Disetujui" value={formatAngka(stats.approved)} tone="green" icon={<CheckCircle2 className="size-5" />} href="/requests?status=APPROVED" />
            <StatCard label="Perlu Revisi" value={formatAngka(stats.revision)} tone="violet" icon={<FileEdit className="size-5" />} href="/requests?status=REVISION_REQUIRED" />
            <StatCard label="Sedang Berlangsung" value={formatAngka(stats.inProgress)} tone="cyan" icon={<CalendarClock className="size-5" />} href="/requests?status=IN_PROGRESS" />
            <StatCard label="Selesai" value={formatAngka(stats.completed)} tone="green" icon={<CheckCircle2 className="size-5" />} href="/requests?status=CLOSED" />
            <StatCard label="Ditolak / Dibatalkan" value={formatAngka(stats.rejected)} tone="red" icon={<XCircle className="size-5" />} href="/requests?status=REJECTED" />
            <StatCard label="Notifikasi Belum Dibaca" value={formatAngka(stats.unreadNotifications)} tone="blue" icon={<Bell className="size-5" />} href="/notifications" />
          </>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Jadwal kegiatan mendatang"
            description="Kegiatan terdekat yang telah terjadwal pada sistem"
            action={
              <Link href={admin ? "/admin/requests" : "/requests"} className="text-xs font-semibold text-brand-700 hover:underline">
                Lihat semua
              </Link>
            }
          />
          <CardBody className="p-0">
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="size-6" />}
                title="Belum ada kegiatan mendatang"
                description="Buat pengajuan kegiatan baru untuk menampilkan jadwal di sini."
                action={
                  <Link href="/requests/new">
                    <Button size="sm">
                      <PlusCircle className="size-4" />
                      Buat Pengajuan
                    </Button>
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((item) => (
                  <li key={item.requestId}>
                    <Link href={`/requests/${item.requestId}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                      <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                        <span className="text-[10px] font-semibold uppercase">{formatTanggal(item.startDate).slice(3, 5)}</span>
                        <span className="text-sm font-black leading-none">{formatTanggal(item.startDate).slice(0, 2)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{item.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {item.registrationNumber ?? "Draft"} · {formatJam(item.startTime)}–{formatJam(item.endTime)} WIB
                          {item.proposerName ? ` · ${item.proposerName}` : ""}
                        </p>
                      </div>
                      <RequestStatusBadge status={item.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Notifikasi terbaru"
            action={
              <Link href="/notifications" className="text-xs font-semibold text-brand-700 hover:underline">
                Semua
              </Link>
            }
          />
          <CardBody className="p-0">
            {notifs.length === 0 ? (
              <EmptyState icon={<Inbox className="size-6" />} title="Belum ada notifikasi" description="Notifikasi status pengajuan akan muncul di sini." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifs.map((n) => (
                  <li key={n.id}>
                    <Link href={n.linkUrl ?? "/notifications"} className="block px-5 py-3 transition hover:bg-slate-50">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-800">{n.title}</p>
                        {!n.isRead ? <span className="mt-1 size-2 shrink-0 rounded-full bg-brand-600" /> : null}
                      </div>
                      {n.message ? <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.message}</p> : null}
                      <p className="mt-1 text-[11px] text-slate-400">{relativeTime(n.createdAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title="Jadwal peminjaman ruangan" description={admin ? "Menunggu verifikasi admin sarana" : "Peminjaman Anda yang akan datang"} />
          <CardBody className="p-0">
            {bookings.length === 0 ? (
              <EmptyState icon={<DoorOpen className="size-6" />} title="Tidak ada peminjaman terjadwal" description="Ajukan peminjaman ruangan melalui formulir pengajuan." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <li key={b.id} className="px-5 py-3">
                    <Link href={`/requests/${b.requestId}`} className="block">
                      <p className="truncate text-sm font-semibold text-slate-800">{b.roomName}</p>
                      <p className="truncate text-xs text-slate-500">
                        {b.buildingName} · {formatTanggal(b.bookingDate)} · {formatJam(b.startTime)}–{formatJam(b.endTime)}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Badge tone={b.status === "APPROVED" ? "green" : "amber"}>{b.status === "APPROVED" ? "Disetujui" : "Menunggu"}</Badge>
                        <span className="text-[11px] text-slate-400">{b.registrationNumber ?? "Draft"}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Aktivitas terakhir" description="Perubahan terbaru pada pengajuan" />
          <CardBody className="p-0">
            {recent.length === 0 ? (
              <EmptyState icon={<ClipboardList className="size-6" />} title="Belum ada aktivitas" description="Aktivitas pengajuan akan tercatat di sini." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/requests/${r.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{r.registrationNumber ?? "Draft"}</p>
                        <p className="truncate text-xs text-slate-500">
                          {r.proposerName ?? "-"} · diperbarui {relativeTime(r.updatedAt)}
                        </p>
                      </div>
                      <RequestStatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={admin ? "Tugas internal terbaru" : "Tugas untuk Anda"} action={admin ? <Link href="/admin/tasks" className="text-xs font-semibold text-brand-700 hover:underline">Kelola</Link> : undefined} />
          <CardBody className="p-0">
            {tasks.length === 0 ? (
              <EmptyState icon={<ListChecks className="size-6" />} title="Belum ada penugasan" description="Penugasan internal dari admin akan tampil di sini." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <li key={t.id} className="px-5 py-3">
                    <p className="truncate text-sm font-semibold text-slate-800">{t.title}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {ACTIVITY_TYPE_LABELS[t.taskType] ?? t.taskType} · tenggat {t.dueDate ? formatTanggalWaktu(t.dueDate) : "-"}
                    </p>
                    <div className="mt-1.5">
                      <TaskStatusBadge status={t.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="border-brand-200 bg-brand-50/60">
        <CardBody className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-brand-900">Siap mengajukan kegiatan atau meminjam ruangan?</p>
            <p className="mt-1 text-xs text-brand-900/70">
              Tiga jenis pengajuan tersedia: kegiatan saja, peminjaman ruangan saja, atau keduanya sekaligus.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/requests/new">
              <Button>
                Mulai Pengajuan
                <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link href="/rooms">
              <Button variant="secondary">
                <DoorOpen className="size-4" />
                Jelajahi Ruangan
              </Button>
            </Link>
            <Link href="/requests">
              <Button variant="ghost">
                <RequestTypeBadge type="EVENT_AND_ROOM" />
                Pengajuan Saya
              </Button>
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
