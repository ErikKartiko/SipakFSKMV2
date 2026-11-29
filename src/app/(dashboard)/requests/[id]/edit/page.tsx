import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { buildings, departments, rooms } from "@/db/schema";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { getRequestDetail } from "@/services/requests.service";
import { getSettings } from "@/lib/settings";
import { RequestWizard } from "@/components/requests/request-wizard";
import { Alert, Button, PageHeader } from "@/components/ui/primitives";
import { EDITABLE_BY_OWNER } from "@/lib/workflows/status";

export const metadata = { title: "Perbaiki Pengajuan" };
export const dynamic = "force-dynamic";

export default async function EditRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;

  let detail;
  try {
    detail = await getRequestDetail(id);
  } catch {
    notFound();
  }

  const admin = isAdminRole(user);
  if (!admin && detail.request.userId !== user.id) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
        <h1 className="text-lg font-bold text-rose-900">Akses ditolak</h1>
        <p className="mt-2 text-sm text-rose-800">Anda tidak berhak mengubah pengajuan ini.</p>
        <Link href="/requests" className="mt-4 inline-block">
          <Button variant="secondary">Kembali</Button>
        </Link>
      </div>
    );
  }

  if (!admin && !EDITABLE_BY_OWNER.includes(detail.request.status as never)) {
    return (
      <div className="space-y-4">
        <PageHeader title="Pengajuan tidak dapat diubah" description="Pengajuan hanya dapat diubah saat berstatus Draft atau Perlu Revisi." />
        <Alert tone="amber">
          Status saat ini: <strong>{detail.request.status}</strong>. Hubungi administrator bila diperlukan perubahan
          jadwal atau data setelah pengajuan diproses.
        </Alert>
        <Link href={`/requests/${id}`}>
          <Button variant="secondary">Kembali ke detail pengajuan</Button>
        </Link>
      </div>
    );
  }

  const [settings, buildingRows, departmentRows, roomRows] = await Promise.all([
    getSettings(),
    db.select().from(buildings).orderBy(asc(buildings.sortOrder)),
    db.select().from(departments).orderBy(asc(departments.name)),
    db.select().from(rooms).orderBy(asc(rooms.name)),
  ]);

  const toForm = (value: unknown) => {
    if (value === null || value === undefined) return "";
    return String(value).slice(0, 10);
  };
  const toTime = (value: unknown) => {
    if (!value) return "";
    return String(value).slice(0, 5);
  };

  const initialForm = {
    requestType: detail.request.requestType,
    proposer: {
      proposerName: detail.request.proposerName ?? "",
      proposerNipNim: detail.request.proposerNipNim ?? "",
      proposerEmail: detail.request.proposerEmail ?? user.email,
      proposerPhone: detail.request.proposerPhone ?? "",
      programStudi: detail.request.programStudi ?? "",
      unitOrganization: detail.request.unitOrganization ?? "",
      responsibleName: detail.request.responsibleName ?? "",
      responsibleContact: detail.request.responsibleContact ?? "",
    },
    activity: detail.activity
      ? {
          name: detail.activity.name,
          activityType: detail.activity.activityType,
          organizer: detail.activity.organizer ?? "",
          description: detail.activity.description ?? "",
          objectives: detail.activity.objectives ?? "",
          targetParticipants: detail.activity.targetParticipants ?? "",
          participantCount: detail.activity.participantCount ?? 0,
          speakerName: detail.activity.speakerName ?? "",
          speakerInstitution: detail.activity.speakerInstitution ?? "",
          speakerStatus: detail.activity.speakerStatus ?? "NOT_REQUIRED",
          speakerHonorarium: Number(detail.activity.speakerHonorarium ?? 0),
          notes: detail.activity.notes ?? "",
          picName: detail.activity.picName ?? "",
          picPhone: detail.activity.picPhone ?? "",
        }
      : undefined,
    schedule: detail.activity
      ? {
          startDate: toForm(detail.activity.startDate),
          endDate: toForm(detail.activity.endDate),
          startTime: toTime(detail.activity.startTime),
          endTime: toTime(detail.activity.endTime),
          prepDate: toForm(detail.activity.prepDate),
          facilityDate: toForm(detail.activity.facilityDate),
          facilityStart: toTime(detail.activity.facilityStart),
          facilityEnd: toTime(detail.activity.facilityEnd),
          scheduleNotes: detail.activity.scheduleNotes ?? "",
        }
      : undefined,
    bookings: detail.bookings.map((b) => ({
      key: b.booking.id,
      roomId: b.booking.roomId,
      bookingDate: toForm(b.booking.bookingDate),
      startTime: toTime(b.booking.startTime),
      endTime: toTime(b.booking.endTime),
      participantCount: b.booking.participantCount ?? 0,
      purpose: b.booking.purpose ?? "",
      facilitiesNeeded: b.booking.facilitiesNeeded ?? [],
      notes: b.booking.notes ?? "",
    })),
    budget: detail.budget
      ? {
          fundingSource: detail.budget.fundingSource ?? "DIPA FAKULTAS",
          fundStatus: detail.budget.fundStatus ?? "UNKNOWN",
          estimatedAmount: Number(detail.budget.estimatedAmount ?? 0),
          requestedAmount: Number(detail.budget.requestedAmount ?? 0),
          notes: detail.budget.notes ?? "",
        }
      : undefined,
    requirements: detail.requirements.map((r) => ({
      key: r.id,
      requirementType: r.requirementType,
      quantity: r.quantity ?? 1,
      unit: r.unit ?? "",
      details: (r.details as Record<string, string>) ?? {},
      notes: r.notes ?? "",
    })),
    exceptionReason: detail.request.exceptionReason ?? "",
  };

  return (
    <div className="space-y-5">
      <Link href={`/requests/${id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="size-4" />
        Kembali ke detail pengajuan
      </Link>
      <PageHeader
        title={detail.request.status === "REVISION_REQUIRED" ? "Perbaiki Pengajuan" : "Lanjutkan Draft Pengajuan"}
        description={
          detail.request.registrationNumber
            ? `Nomor registrasi ${detail.request.registrationNumber}. Perbaikan data akan tercatat pada timeline pengajuan.`
            : "Draft belum memiliki nomor registrasi. Nomor dibuat otomatis saat pengajuan dikirim."
        }
      />
      {detail.request.revisionNote ? (
        <Alert tone="amber" title="Catatan revisi dari admin">
          {detail.request.revisionNote}
        </Alert>
      ) : null}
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
        rooms={roomRows.map((r) => ({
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
        editRequestId={id}
        initialForm={JSON.parse(JSON.stringify(initialForm))}
        initialDocs={JSON.parse(
          JSON.stringify(
            detail.documents
              .filter((d) => d.isCurrent)
              .map((d) => ({
                id: d.id,
                title: d.title,
                documentType: d.documentType,
                fileName: d.fileName,
                sizeBytes: d.sizeBytes,
                version: d.version,
              })),
          ),
        )}
      />
    </div>
  );
}
