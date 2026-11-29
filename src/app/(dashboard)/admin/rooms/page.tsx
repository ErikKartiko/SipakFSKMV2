import { requireRolesPage } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/primitives";
import { FacilitiesManager } from "@/components/admin/facilities-manager";

export const metadata = { title: "Master Ruangan" };
export const dynamic = "force-dynamic";

export default async function AdminRoomsPage() {
  await requireRolesPage(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Master Ruangan"
        description="Kelola gedung, ruangan, kapasitas, fasilitas, jam operasional, aturan peminjaman, dan jadwal pemblokiran tanpa mengubah source code."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Master Ruangan</span></span>}
      />
      <FacilitiesManager initialTab="rooms" />
    </div>
  );
}
