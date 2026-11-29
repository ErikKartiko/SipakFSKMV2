import { requireRolesPage } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/primitives";
import { ReportsView } from "@/components/admin/reports-view";

export const metadata = { title: "Monitoring Kegiatan" };
export const dynamic = "force-dynamic";

export default async function LeadershipActivitiesPage() {
  await requireRolesPage(["LEADERSHIP", "ADMIN", "SUPER_ADMIN"]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Monitoring Kegiatan"
        description="Pantau seluruh kegiatan fakultas beserta status pengajuan, jadwal, peserta, ruangan, dan anggarannya."
        breadcrumb={<span>Pimpinan <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Monitoring Kegiatan</span></span>}
      />
      <ReportsView defaultType="activities" showTypeSelector={false} />
    </div>
  );
}
