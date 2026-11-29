import { requireRolesPage } from "@/lib/auth/session";
import { Alert, PageHeader } from "@/components/ui/primitives";
import { ReportsView } from "@/components/admin/reports-view";
import { FileSpreadsheet } from "lucide-react";

export const metadata = { title: "Laporan Eksekutif" };
export const dynamic = "force-dynamic";

export default async function LeadershipReportsPage() {
  await requireRolesPage(["LEADERSHIP", "ADMIN", "SUPER_ADMIN"]);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan Eksekutif"
        description="Pilih jenis laporan, tentukan periode dan filter, lalu unduh dalam format Excel (.xlsx) atau PDF untuk kebutuhan rapat pimpinan."
        breadcrumb={<span>Pimpinan <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Laporan Eksekutif</span></span>}
      />
      <Alert tone="blue" icon={<FileSpreadsheet className="size-4" />} title="Jenis laporan tersedia">
        Rekap kegiatan, rekap peminjaman ruangan, rekap penggunaan ruangan, rekap anggaran, rekap kebutuhan (konsumsi &
        transportasi), rekap kegiatan mahasiswa/dosen (filter jenis pengajuan &amp; prodi), rekap dokumen, dan rekap
        pekerjaan administrasi.
      </Alert>
      <ReportsView />
    </div>
  );
}
