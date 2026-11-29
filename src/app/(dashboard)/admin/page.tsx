import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  DoorOpen,
  FileEdit,
  ListChecks,
  PlusCircle,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { requireRolesPage } from "@/lib/auth/session";
import { getAdminDashboardStats } from "@/services/stats.service";
import { db } from "@/db";
import { activities, budgets, requests, roomBookings, rooms, buildings, internalTasks } from "@/db/schema";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { RequestStatusBadge, BookingStatusBadge, TaskStatusBadge } from "@/components/ui/status-badge";
import { BarChartCard, PieChartCard } from "@/components/charts";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";
import { formatAngka, formatJam, formatRupiah, formatTanggal, relativeTime, todayInJakarta } from "@/lib/utils";

export const metadata = { title: "Dashboard Admin" };
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireRolesPage(["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"]);
  const stats = await getAdminDashboardStats();
  const today = todayInJakarta();

  const [waitingVerification, pendingBookings, openTasks, waitingReport, monthly, byType, budgetTotals, todaysBookings] =
    await Promise.all([
      db
        .select({
          id: requests.id,
          registrationNumber: requests.registrationNumber,
          status: requests.status,
          submittedAt: requests.submittedAt,
          proposerName: requests.proposerName,
          name: sql<string | null>`(SELECT a.name FROM activities a WHERE a.request_id = ${requests.id} LIMIT 1)`,
        })
        .from(requests)
        .where(inArray(requests.status, ["SUBMITTED", "ADMIN_REVIEW"]))
        .orderBy(asc(requests.submittedAt))
        .limit(8),
      db
        .select({
          id: roomBookings.id,
          bookingDate: roomBookings.bookingDate,
          startTime: roomBookings.startTime,
          endTime: roomBookings.endTime,
          roomName: rooms.name,
          buildingName: buildings.name,
          requestId: requests.id,
          registrationNumber: requests.registrationNumber,
          proposerName: requests.proposerName,
        })
        .from(roomBookings)
        .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
        .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
        .innerJoin(requests, eq(requests.id, roomBookings.requestId))
        .where(eq(roomBookings.status, "PENDING"))
        .orderBy(asc(roomBookings.bookingDate))
        .limit(8),
      db
        .select({
          id: internalTasks.id,
          title: internalTasks.title,
          status: internalTasks.status,
          dueDate: internalTasks.dueDate,
          priority: internalTasks.priority,
        })
        .from(internalTasks)
        .where(inArray(internalTasks.status, ["PENDING", "IN_PROGRESS"]))
        .orderBy(asc(internalTasks.dueDate))
        .limit(6),
      db
        .select({
          id: requests.id,
          registrationNumber: requests.registrationNumber,
          name: sql<string | null>`(SELECT a.name FROM activities a WHERE a.request_id = ${requests.id} LIMIT 1)`,
          startDate: sql<string | null>`(SELECT a.start_date FROM activities a WHERE a.request_id = ${requests.id} LIMIT 1)`,
          status: requests.status,
        })
        .from(requests)
        .where(inArray(requests.status, ["COMPLETED", "REPORT_PENDING"]))
        .orderBy(desc(requests.updatedAt))
        .limit(6),
      db
        .select({
          month: sql<string>`TO_CHAR(${activities.startDate}, 'YYYY-MM')`,
          total: sql<number>`COUNT(*)::int`,
        })
        .from(requests)
        .innerJoin(activities, eq(activities.requestId, requests.id))
        .where(sql`${activities.startDate} >= ${today.slice(0, 4)}-01-01`)
        .groupBy(sql`TO_CHAR(${activities.startDate}, 'YYYY-MM')`)
        .orderBy(sql`TO_CHAR(${activities.startDate}, 'YYYY-MM')`),
      db
        .select({ activityType: activities.activityType, total: sql<number>`COUNT(*)::int` })
        .from(requests)
        .innerJoin(activities, eq(activities.requestId, requests.id))
        .groupBy(activities.activityType),
      db
        .select({
          estimated: sql<number>`COALESCE(SUM(${budgets.estimatedAmount}),0)::numeric`,
          requested: sql<number>`COALESCE(SUM(${budgets.requestedAmount}),0)::numeric`,
          approved: sql<number>`COALESCE(SUM(${budgets.approvedAmount}),0)::numeric`,
          realized: sql<number>`COALESCE(SUM(${budgets.realizedAmount}),0)::numeric`,
        })
        .from(budgets),
      db
        .select({
          id: roomBookings.id,
          roomName: rooms.name,
          startTime: roomBookings.startTime,
          endTime: roomBookings.endTime,
          status: roomBookings.status,
          requestId: requests.id,
          registrationNumber: requests.registrationNumber,
        })
        .from(roomBookings)
        .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
        .innerJoin(requests, eq(requests.id, roomBookings.requestId))
        .where(and(eq(roomBookings.bookingDate, today), inArray(roomBookings.status, ["PENDING", "APPROVED"])))
        .orderBy(asc(roomBookings.startTime))
        .limit(8),
    ]);

  const monthlyData = monthly.map((m) => ({ month: m.month, total: m.total }));
  const typeData = byType.map((t) => ({
    name: ACTIVITY_TYPE_LABELS[t.activityType] ?? t.activityType,
    value: t.total,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Admin"
        description={`Selamat bertugas, ${user.fullName}. Ringkasan pekerjaan verifikasi, sarana, anggaran, dan pelaporan fakultas.`}
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Dashboard</span></span>}
        actions={
          <>
            <Link href="/admin/reports">
              <Button variant="secondary">
                <ClipboardList className="size-4" />
                Laporan
              </Button>
            </Link>
            <Link href="/requests/new">
              <Button>
                <PlusCircle className="size-4" />
                Buat Pengajuan
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Menunggu Verifikasi" value={formatAngka(stats.waitingVerification)} tone="amber" icon={<Clock className="size-5" />} href="/admin/requests?status=SUBMITTED" hint={`Revisi: ${formatAngka(stats.revision)}`} />
        <StatCard label="Menunggu Anggaran" value={formatAngka(stats.waitingBudget)} tone="amber" icon={<Coins className="size-5" />} href="/admin/budgets" />
        <StatCard label="Menunggu Ruangan" value={formatAngka(stats.waitingRoom)} tone="amber" icon={<DoorOpen className="size-5" />} href="/admin/calendar" hint={`Pemesanan pending: ${formatAngka(stats.pendingBookings)}`} />
        <StatCard label="Disetujui" value={formatAngka(stats.approved)} tone="green" icon={<CheckCircle2 className="size-5" />} href="/admin/requests?status=APPROVED" />
        <StatCard label="Total Pengajuan" value={formatAngka(stats.totalRequests)} icon={<ClipboardList className="size-5" />} href="/admin/requests" />
        <StatCard label="Menunggu Laporan" value={formatAngka(stats.waitingReport)} tone="violet" icon={<FileEdit className="size-5" />} href="/admin/requests?status=REPORT_PENDING" />
        <StatCard label="Tugas Internal Terbuka" value={formatAngka(stats.openTasks)} tone="blue" icon={<ListChecks className="size-5" />} href="/admin/tasks" />
        <StatCard label="Ditolak" value={formatAngka(stats.rejected)} tone="red" icon={<XCircle className="size-5" />} href="/admin/requests?status=REJECTED" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="sm:col-span-2 xl:col-span-4">
          <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MoneyBlock label="Total estimasi anggaran" value={Number(budgetTotals[0]?.estimated ?? 0)} tone="slate" />
            <MoneyBlock label="Total diajukan" value={Number(budgetTotals[0]?.requested ?? 0)} tone="blue" />
            <MoneyBlock label="Total disetujui" value={Number(budgetTotals[0]?.approved ?? 0)} tone="green" />
            <MoneyBlock label="Total realisasi" value={Number(budgetTotals[0]?.realized ?? 0)} tone="violet" />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <BarChartCard title="Pengajuan kegiatan per bulan" description={`Tahun ${today.slice(0, 4)}`} data={monthlyData} xKey="month" series={[{ key: "total", label: "Jumlah kegiatan" }]} />
        <PieChartCard title="Distribusi jenis kegiatan" data={typeData} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Antrean verifikasi"
            description="Pengajuan yang menunggu pemeriksaan admin"
            action={<Link href="/admin/requests?status=SUBMITTED" className="text-xs font-semibold text-brand-700 hover:underline">Lihat semua</Link>}
          />
          <CardBody className="p-0">
            {waitingVerification.length === 0 ? (
              <EmptyState icon={<ShieldCheck className="size-6" />} title="Tidak ada antrean verifikasi" description="Semua pengajuan telah diproses." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {waitingVerification.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/requests/${r.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{r.name ?? "Peminjaman ruangan"}</p>
                        <p className="truncate text-xs text-slate-500">
                          {r.registrationNumber ?? "Draft"} · {r.proposerName} · dikirim {relativeTime(r.submittedAt)}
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
          <CardHeader
            title="Pemesanan ruangan menunggu verifikasi"
            description="Verifikasi oleh admin sarana"
            action={<Link href="/admin/calendar" className="text-xs font-semibold text-brand-700 hover:underline">Kalender</Link>}
          />
          <CardBody className="p-0">
            {pendingBookings.length === 0 ? (
              <EmptyState icon={<DoorOpen className="size-6" />} title="Tidak ada pemesanan menunggu" description="Seluruh pemesanan ruangan telah diverifikasi." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {pendingBookings.map((b) => (
                  <li key={b.id}>
                    <Link href={`/admin/requests/${b.requestId}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{b.roomName}</p>
                        <p className="truncate text-xs text-slate-500">
                          {b.buildingName} · {formatTanggal(b.bookingDate)} {formatJam(b.startTime)}–{formatJam(b.endTime)} · {b.proposerName}
                        </p>
                      </div>
                      <Badge tone="amber">Menunggu</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Kegiatan hari ini" description={formatTanggal(today)} icon={<CalendarClock className="size-5" />} />
          <CardBody className="p-0">
            {todaysBookings.length === 0 ? (
              <EmptyState icon={<Users className="size-6" />} title="Tidak ada penggunaan ruangan hari ini" description="Kalender ruangan kosong untuk tanggal ini." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {todaysBookings.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">{b.roomName}</p>
                      <p className="truncate text-xs text-slate-500">
                        {formatJam(b.startTime)}–{formatJam(b.endTime)} · {b.registrationNumber ?? "Draft"}
                      </p>
                    </div>
                    <BookingStatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Menunggu laporan & penugasan terbuka" />
          <CardBody className="space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Menunggu laporan kegiatan</p>
              {waitingReport.length === 0 ? (
                <p className="mt-1.5 text-sm text-slate-500">Tidak ada kegiatan menunggu laporan.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {waitingReport.map((r) => (
                    <li key={r.id}>
                      <Link href={`/admin/requests/${r.id}`} className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs transition hover:bg-brand-50">
                        <span className="truncate font-semibold text-slate-700">{r.name ?? "Kegiatan"}</span>
                        <RequestStatusBadge status={r.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Penugasan internal terbuka</p>
              {openTasks.length === 0 ? (
                <p className="mt-1.5 text-sm text-slate-500">Tidak ada tugas terbuka.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {openTasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs">
                      <span className="truncate font-semibold text-slate-700">{t.title}</span>
                      <TaskStatusBadge status={t.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function MoneyBlock({ label, value, tone }: { label: string; value: number; tone: "slate" | "blue" | "green" | "violet" }) {
  return (
    <div
      className={
        tone === "blue"
          ? "rounded-lg border border-brand-200 bg-brand-50 p-4"
          : tone === "green"
            ? "rounded-lg border border-emerald-200 bg-emerald-50 p-4"
            : tone === "violet"
              ? "rounded-lg border border-violet-200 bg-violet-50 p-4"
              : "rounded-lg border border-slate-200 bg-slate-50 p-4"
      }
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{formatRupiah(value)}</p>
    </div>
  );
}
