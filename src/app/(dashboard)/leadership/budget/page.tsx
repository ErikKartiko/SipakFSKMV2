import { requireRolesPage } from "@/lib/auth/session";
import { getLeadershipStats } from "@/services/stats.service";
import { Alert, PageHeader, StatCard } from "@/components/ui/primitives";
import { ReportsView } from "@/components/admin/reports-view";
import { Coins, Info, TrendingUp, Wallet } from "lucide-react";
import { formatRupiah } from "@/lib/utils";

export const metadata = { title: "Monitoring Anggaran" };
export const dynamic = "force-dynamic";

export default async function LeadershipBudgetPage() {
  await requireRolesPage(["LEADERSHIP", "ADMIN", "SUPER_ADMIN"]);
  const year = new Date().getFullYear();
  const stats = await getLeadershipStats({ from: `${year}-01-01`, to: `${year}-12-31` });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Monitoring Anggaran"
        description={`Ringkasan dan rincian anggaran kegiatan tahun ${year}. Estimasi dan realisasi disajikan terpisah.`}
        breadcrumb={<span>Pimpinan <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Monitoring Anggaran</span></span>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Estimasi" value={formatRupiah(stats.budget.estimated)} icon={<Wallet className="size-5" />} />
        <StatCard label="Total Diajukan" value={formatRupiah(stats.budget.requested)} tone="blue" icon={<Coins className="size-5" />} />
        <StatCard label="Total Disetujui" value={formatRupiah(stats.budget.approved)} tone="green" icon={<TrendingUp className="size-5" />} />
        <StatCard label="Total Realisasi" value={formatRupiah(stats.budget.realized)} tone="violet" icon={<TrendingUp className="size-5" />} />
      </div>

      <Alert tone="blue" icon={<Info className="size-4" />} title="Batas kewenangan sistem">
        SIPAK mencatat pengajuan, persetujuan, dan realisasi anggaran kegiatan. Sistem tidak melakukan pencairan dana
        atau transaksi keuangan karena belum ada integrasi resmi dengan sistem keuangan universitas.
      </Alert>

      <ReportsView defaultType="budget" showTypeSelector={false} defaultFilters={{ year: String(year) }} />
    </div>
  );
}
