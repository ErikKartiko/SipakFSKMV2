import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser, hasRole, isAdminRole } from "@/lib/auth/session";
import { getRequestDetail } from "@/services/requests.service";
import { RequestDetail } from "@/components/requests/request-detail";
import { Button } from "@/components/ui/primitives";

export const metadata = { title: "Detail Pengajuan" };
export const dynamic = "force-dynamic";

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) return null;

  let detail;
  try {
    detail = await getRequestDetail(id);
  } catch {
    notFound();
  }

  const admin = isAdminRole(user);
  const isOwner = detail.request.userId === user.id;
  if (!admin && !isOwner) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
        <h1 className="text-lg font-bold text-rose-900">Akses ditolak</h1>
        <p className="mt-2 text-sm text-rose-800">
          Anda tidak berhak melihat pengajuan milik pengguna lain. Pemeriksaan hak akses dilakukan di sisi server.
        </p>
        <Link href="/requests" className="mt-4 inline-block">
          <Button variant="secondary">Kembali ke Pengajuan Saya</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link href={admin ? "/admin/requests" : "/requests"} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="size-4" />
        {admin ? "Kembali ke semua pengajuan" : "Kembali ke pengajuan saya"}
      </Link>
      <RequestDetail
        requestId={id}
        initial={JSON.parse(JSON.stringify(detail))}
        canAdmin={hasRole(user, ["ADMIN", "SUPER_ADMIN", "ACTIVITY_ADMIN"])}
        canFacility={hasRole(user, ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"])}
      />
    </div>
  );
}
