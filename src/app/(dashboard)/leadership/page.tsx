import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  DoorOpen,
  FileSpreadsheet,
  TrendingUp,
} from "lucide-react";
import { requireRolesPage } from "@/lib/auth/session";
import { getLeadershipStats } from "@/services/stats.service";
import { getRoomUsageStats } from "@/services/rooms.service";
import { addDaysToDate, todayInJakarta } from "@/lib/utils";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { BarChartCard, LineChartCard, PieChartCard } from "@/components/charts";
import { formatAngka, formatRupiah, formatTanggal } from "@/lib/utils";

export const metadata = { title: "Dashboard Pimpinan" };
export const dynamic = "force-dynamic";

export default async function LeadershipDashboardPage() {
  const user = await requireRolesPage(["LEADERSHIP", "ADMIN", "SUPER_ADMIN"]);
  const today = todayInJakarta();
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const yearEnd = `${today.slice(0, 4)}-12-31`;

  const [stats, roomUsage] = await Promise.all([
    getLeadershipStats({ from: yearStart, to: yearEnd }),
    getRoomUsageStats(addDaysToDate(today, -90), addDaysToDate(today, 90)),
  ]);

  const monthly = stats.monthly.map((m) => ({
    month: m.month,
    total: m.total,
    budget: m.budget,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Pimpinan"
        description={`Monitoring kegiatan, anggaran, dan penggunaan sarana ${stats.range.from === yearStart ? `tahun ${today.slice(0, 4)}` : `${formatTanggal(stats.range.from)} – ${formatTanggal(stats.range.to)}`}.`}
        breadcrumb={<span>Pimpinan <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Dashboard</span></span>}
        actions={
          <>
            <Link href="/leadership/reports">
              <Button variant="secondary">
                <FileSpreadsheet className="size-4" />
                Laporan Eksekutif
              </Button>
            </Link>
            <a href={`/api/v1/reports/export?type=activities&format=pdf&from=${yearStart}&to=${yearEnd}`}>
              <Button>
                <TrendingUp className="size-4" />
                Unduh PDF
              </Button>
            </a>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Kegiatan" value={formatAngka(stats.summary.totalActivities)} icon={<ClipboardList className="size-5" />} href="/leadership/activities" hint={`Total pengajuan: ${formatAngka(stats.summary.totalRequests)}`} />
        <StatCard label="Menunggu Proses" value={formatAngka(stats.summary.pending)} tone="amber" icon={<Clock className="size-5" />} href="/leadership/activities" />
        <StatCard label="Kegiatan Disetujui" value={formatAngka(stats.summary.approved)} tone="green" icon={<CheckCircle2 className="size-5" />} href="/leadership/activities" />
        <StatCard label="Kegiatan Selesai" value={formatAngka(stats.summary.completed)} tone="cyan" icon={<CalendarCheck2 className="size-5" />} href="/leadership/activities" />
        <StatCard label="Pengajuan Bermasalah" value={formatAngka(stats.summary.problem)} tone="red" icon={<AlertTriangle className="size-5" />} hint="Perlu revisi atau ditolak" href="/leadership/activities" />
        <StatCard label="Total Penggunaan Ruangan" value={formatAngka(stats.summary.totalBookings)} tone="blue" icon={<DoorOpen className="size-5" />} href="/leadership/rooms" />
        <StatCard label="Anggaran Disetujui" value={formatRupiah(stats.budget.approved)} tone="green" icon={<Coins className="size-5" />} href="/leadership/budget" />
        <StatCard label="Realisasi Anggaran" value={formatRupiah(stats.budget.realized)} tone="violet" icon={<TrendingUp className="size-5" />} href="/leadership/budget" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <BarChartCard title="Statistik kegiatan per bulan" description={`Jumlah kegiatan tahun ${today.slice(0, 4)}`} data={monthly} xKey="month" series={[{ key: "total", label: "Jumlah kegiatan" }]} />
        <LineChartCard title="Tren anggaran disetujui" description="Nilai anggaran disetujui per bulan" data={monthly} xKey="month" series={[{ key: "budget", label: "Anggaran disetujui" }]} currency />
        <PieChartCard title="Distribusi kegiatan berdasarkan jenis" data={stats.byType.map((t) => ({ name: t.label, value: t.total }))} />
        <Card>
          <CardHeader title="Ruangan paling sering digunakan" description="90 hari sebelum dan sesudah hari ini" />
          <CardBody className="p-0">
            {stats.roomUsage.length === 0 ? (
              <EmptyState icon={<DoorOpen className="size-6" />} title="Belum ada penggunaan ruangan" description="Data akan tampil setelah peminjaman diproses." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {stats.roomUsage.slice(0, 8).map((r) => {
                  const max = Math.max(...stats.roomUsage.map((x) => x.total), 1);
                  return (
                    <li key={`${r.roomName}-${r.buildingName}`} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">{r.roomName}</p>
                          <p className="truncate text-xs text-slate-500">{r.buildingName}</p>
                        </div>
                        <Badge tone="blue">{formatAngka(r.total)}×</Badge>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${(r.total / max) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Ringkasan anggaran" description="Perbandingan estimasi, pengajuan, persetujuan, dan realisasi" />
          <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Estimasi", value: stats.budget.estimated, tone: "slate" },
              { label: "Diajukan", value: stats.budget.requested, tone: "blue" },
              { label: "Disetujui", value: stats.budget.approved, tone: "green" },
              { label: "Realisasi", value: stats.budget.realized, tone: "violet" },
            ].map((item) => (
              <div
                key={item.label}
                className={
                  item.tone === "green"
                    ? "rounded-lg border border-emerald-200 bg-emerald-50 p-4"
                    : item.tone === "blue"
                      ? "rounded-lg border border-brand-200 bg-brand-50 p-4"
                      : item.tone === "violet"
                        ? "rounded-lg border border-violet-200 bg-violet-50 p-4"
                        : "rounded-lg border border-slate-200 bg-slate-50 p-4"
                }
              >
                <p className="text-xs font-medium uppercase tracking-wide text-slate-600">{item.label}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatRupiah(item.value)}</p>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Statistik penggunaan ruangan" description="Termasuk total jam pemakaian" />
          <CardBody className="space-y-2">
            {roomUsage.slice(0, 6).map((r) => (
              <div key={r.roomId} className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs">
                <span className="truncate font-semibold text-slate-700">{r.roomName}</span>
                <span className="shrink-0 text-slate-500">
                  {formatAngka(r.total)}× · {r.hours.toFixed(1)} jam
                </span>
              </div>
            ))}
            {roomUsage.length === 0 ? <p className="text-sm text-slate-500">Belum ada data penggunaan ruangan.</p> : null}
            <p className="pt-2 text-[11px] text-slate-400">
              Disiapkan untuk {user.fullName}. Data diperbarui {formatTanggal(today)}.
            </p>
          </CardBody>
        </Card>
      </div>

      <p className="text-xs text-slate-500">
        Periode data: {formatTanggal(stats.range.from)} – {formatTanggal(stats.range.to)} · Zona waktu Asia/Jakarta ·
        Tahun berjalan {yearEnd.slice(0, 4)}
      </p>
    </div>
  );
}
