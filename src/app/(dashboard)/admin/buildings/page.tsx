import { requireRolesPage } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/primitives";
import { FacilitiesManager } from "@/components/admin/facilities-manager";

export const metadata = { title: "Master Gedung" };
export const dynamic = "force-dynamic";

export default async function AdminBuildingsPage() {
  await requireRolesPage(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Master Gedung"
        description="Kelola data gedung fakultas. Setiap gedung menaungi sejumlah ruangan dengan kapasitas dan aturannya masing-masing."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Master Gedung</span></span>}
      />
      <FacilitiesManager initialTab="buildings" />
    </div>
  );
}
