import { requireRolesPage } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/primitives";
import { ReportsView } from "@/components/admin/reports-view";

export const metadata = { title: "Laporan" };
export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireRolesPage(["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan"
        description="Rekap kegiatan, peminjaman dan penggunaan ruangan, anggaran, kebutuhan, dokumen, serta pekerjaan administrasi. Ekspor ke Excel (.xlsx) dan PDF."
        breadcrumb={<span>Admin <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Laporan</span></span>}
      />
      <ReportsView />
    </div>
  );
}
