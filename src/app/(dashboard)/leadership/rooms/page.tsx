import Link from "next/link";
import { DoorOpen } from "lucide-react";
import { requireRolesPage } from "@/lib/auth/session";
import { getRoomUsageStats } from "@/services/rooms.service";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui/primitives";
import { ReportsView } from "@/components/admin/reports-view";
import { addDaysToDate, formatAngka, todayInJakarta } from "@/lib/utils";

export const metadata = { title: "Monitoring Ruangan" };
export const dynamic = "force-dynamic";

export default async function LeadershipRoomsPage() {
  await requireRolesPage(["LEADERSHIP", "ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"]);
  const today = todayInJakarta();
  const usage = await getRoomUsageStats(addDaysToDate(today, -180), addDaysToDate(today, 180));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Monitoring Ruangan"
        description="Rekap penggunaan ruangan fakultas beserta intensitas dan total jam pemakaian."
        breadcrumb={<span>Pimpinan <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Monitoring Ruangan</span></span>}
        actions={
          <Link href="/admin/calendar">
            <Button variant="secondary">
              <DoorOpen className="size-4" />
              Kalender semua ruangan
            </Button>
          </Link>
        }
      />

      <Card>
        <CardHeader title="Intensitas penggunaan ruangan" description="Periode 180 hari sebelum dan sesudah hari ini" />
        <CardBody className="p-0">
          {usage.length === 0 ? (
            <EmptyState icon={<DoorOpen className="size-6" />} title="Belum ada data penggunaan" description="Data tampil setelah peminjaman ruangan diproses." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                    <th className="px-4 py-2.5">Ruangan</th>
                    <th className="px-4 py-2.5">Gedung</th>
                    <th className="px-4 py-2.5 text-center">Jumlah pemesanan</th>
                    <th className="px-4 py-2.5 text-center">Disetujui</th>
                    <th className="px-4 py-2.5 text-right">Total jam</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.map((r) => (
                    <tr key={r.roomId} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5 font-semibold text-slate-800">{r.roomName}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{r.buildingName}</td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge tone="blue">{formatAngka(r.total)}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge tone="green">{formatAngka(r.approved)}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs">{r.hours.toFixed(1)} jam</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <ReportsView defaultType="rooms" showTypeSelector={false} defaultFilters={{ year: today.slice(0, 4) }} />
    </div>
  );
}
