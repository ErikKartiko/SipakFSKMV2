import Link from "next/link";
import { CalendarDays, PlusCircle } from "lucide-react";
import { Button, PageHeader } from "@/components/ui/primitives";
import { CalendarView } from "@/components/rooms/calendar-view";

export const metadata = { title: "Kalender Ketersediaan Ruangan" };
export const dynamic = "force-dynamic";

export default function CalendarPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Kalender Ketersediaan Ruangan"
        description="Pantau ketersediaan seluruh ruangan fakultas dalam tampilan bulanan, mingguan, dan daftar. Pemesanan yang masih menunggu verifikasi menahan slot sementara."
        breadcrumb={
          <span>
            Dashboard <span className="mx-1">/</span>{" "}
            <span className="font-semibold text-slate-700">Kalender Ruangan</span>
          </span>
        }
        actions={
          <>
            <Link href="/rooms">
              <Button variant="secondary">
                <CalendarDays className="size-4" />
                Daftar Ruangan
              </Button>
            </Link>
            <Link href="/requests/new">
              <Button>
                <PlusCircle className="size-4" />
                Ajukan Peminjaman
              </Button>
            </Link>
          </>
        }
      />
      <CalendarView />
    </div>
  );
}
