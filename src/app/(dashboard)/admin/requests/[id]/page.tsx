import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { getRequestDetail } from "@/services/requests.service";
import { RequestDetail } from "@/components/requests/request-detail";
import { Alert, Button } from "@/components/ui/primitives";

export const metadata = { title: "Detail Verifikasi Pengajuan" };
export const dynamic = "force-dynamic";

export default async function AdminRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) return null;

  if (!hasRole(user, ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"])) {
    return (
      <Alert tone="red" title="Akses ditolak">
        Halaman ini hanya dapat diakses oleh administrator. Seluruh pemeriksaan hak akses dilakukan di sisi server.
        <div className="mt-3">
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">Kembali ke Dashboard</Button>
          </Link>
        </div>
      </Alert>
    );
  }

  let detail;
  try {
    detail = await getRequestDetail(id);
  } catch {
    notFound();
  }

  const isLeadershipOnly = hasRole(user, ["LEADERSHIP"]) && !hasRole(user, ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"]);

  return (
    <div className="space-y-4">
      <Link href="/admin/requests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="size-4" />
        Kembali ke semua pengajuan
      </Link>
      {isLeadershipOnly ? (
        <Alert tone="amber" title="Mode hanya-baca">
          Anda masuk sebagai pimpinan. Tindakan verifikasi dan persetujuan hanya dapat dilakukan administrator yang
          berwenang.
        </Alert>
      ) : null}
      <RequestDetail
        requestId={id}
        initial={JSON.parse(JSON.stringify(detail))}
        canAdmin={!isLeadershipOnly && hasRole(user, ["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"])}
        canFacility={!isLeadershipOnly && hasRole(user, ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"])}
      />
    </div>
  );
}
