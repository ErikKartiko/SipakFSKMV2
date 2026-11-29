import { asc } from "drizzle-orm";
import { db } from "@/db";
import { buildings, departments, rooms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/primitives";
import { RequestWizard } from "@/components/requests/request-wizard";
import { Alert } from "@/components/ui/primitives";
import { Info } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata = { title: "Buat Pengajuan Baru" };
export const dynamic = "force-dynamic";

export default async function NewRequestPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [settings, buildingRows, departmentRows, roomRows] = await Promise.all([
    getSettings(),
    db.select().from(buildings).orderBy(asc(buildings.sortOrder)),
    db.select().from(departments).orderBy(asc(departments.name)),
    db.select().from(rooms).orderBy(asc(rooms.name)),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Buat Pengajuan Baru"
        description="Isi formulir bertahap berikut. Data tersimpan sebagai draft dan dapat dilanjutkan kapan saja sebelum dikirim."
        breadcrumb={
          <span>
            Dashboard <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Buat Pengajuan</span>
          </span>
        }
      />

      <Alert tone="blue" icon={<Info className="size-4" />} title="Ketentuan pengajuan">
        Kegiatan dengan TOR wajib diajukan minimal {settings.leadTimeTorDays} hari kerja sebelum pelaksanaan, rapat
        minimal {settings.leadTimeMeetingDays} hari kerja. Hari kerja tidak termasuk Sabtu, Minggu, dan hari libur yang
        terdaftar. Pengecualian dapat diberikan administrator dengan alasan yang tercatat.
      </Alert>

      <RequestWizard
        profile={{
          fullName: user.fullName,
          email: user.email,
          nipNim: user.nipNim,
          phone: user.phone,
          departmentName: user.departmentName,
          userType: user.userType,
        }}
        buildings={buildingRows.map((b) => ({ id: b.id, code: b.code, name: b.name }))}
        rooms={roomRows
          .filter((r) => r.status === "ACTIVE")
          .map((r) => ({
            id: r.id,
            code: r.code,
            name: r.name,
            capacity: r.capacity,
            floor: r.floor,
            roomType: r.roomType,
            buildingId: r.buildingId,
          }))}
        departments={departmentRows.map((d) => ({ code: d.code, name: d.name }))}
        policies={{
          leadTimeTorDays: settings.leadTimeTorDays,
          leadTimeMeetingDays: settings.leadTimeMeetingDays,
          leadTimeDefaultDays: settings.leadTimeDefaultDays,
          maxUploadSizeMb: settings.maxUploadSizeMb,
        }}
      />
    </div>
  );
}
