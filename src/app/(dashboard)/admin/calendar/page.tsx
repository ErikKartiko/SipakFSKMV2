import Link from "next/link";
import { DoorOpen } from "lucide-react";
import { requireRolesPage } from "@/lib/auth/session";
import { Button, PageHeader } from "@/components/ui/primitives";
import { CalendarView } from "@/components/rooms/calendar-view";

export const metadata = { title: "Kalender Semua Ruangan" };
export const dynamic = "force-dynamic";

export default async function AdminCalendarPage() {
  await requireRolesPage(["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Kalender Semua Ruangan"
        description="Seluruh pemesanan ruangan fakultas termasuk yang masih menunggu verifikasi, disetujui, dan jadwal pemeliharaan."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Kalender Semua Ruangan</span></span>}
        actions={
          <Link href="/admin/rooms">
            <Button variant="secondary">
              <DoorOpen className="size-4" />
              Master Ruangan
            </Button>
          </Link>
        }
      />
      <CalendarView adminMode />
    </div>
  );
}
