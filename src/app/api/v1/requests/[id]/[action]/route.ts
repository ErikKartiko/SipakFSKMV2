import { and, asc, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import {
  activityLogs,
  activityRequirements,
  budgets,
  documents,
  requestComments,
  requests,
} from "@/db/schema";
import { ApiError, ok, parseBody, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import {
  assertCanView,
  cancelRequest,
  getRequestDetail,
  submitRequest,
} from "@/services/requests.service";
import { budgetSchema, commentSchema, documentMetaSchema, requirementInputSchema } from "@/lib/validations";
import { evaluateBusinessRules } from "@/lib/workflows/business-rules";
import { getSettings } from "@/lib/settings";
import { storeUploadedFile } from "@/lib/storage";
import { logActivity } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; action: string }> };

async function loadAndAuthorize(id: string) {
  const user = await requireAuth();
  const detail = await getRequestDetail(id);
  assertCanView(user, detail.request, isAdminRole(user));
  return { user, detail, admin: isAdminRole(user) };
}

/* ---------------------------------- GET ---------------------------------- */

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id, action } = await ctx.params;
    const { detail, user, admin } = await loadAndAuthorize(id);

    switch (action) {
      case "timeline": {
        const logs = await db
          .select()
          .from(activityLogs)
          .where(and(eq(activityLogs.entityType, "request"), eq(activityLogs.entityId, id)))
          .orderBy(asc(activityLogs.createdAt));

        const events = [
          ...detail.approvals.map((a) => ({
            id: `approval-${a.id}`,
            at: a.createdAt,
            actor: a.actorName ?? "Sistem",
            stage: a.stage,
            action: a.action,
            description: a.notes ?? null,
            statusBefore: a.statusBefore,
            statusAfter: a.statusAfter,
            kind: "approval" as const,
          })),
          ...logs.map((l) => ({
            id: `log-${l.id}`,
            at: l.createdAt,
            actor: l.actorName ?? "Sistem",
            stage: "AKTIVITAS",
            action: l.action,
            description: l.description ?? null,
            statusBefore: null,
            statusAfter: null,
            kind: "log" as const,
          })),
        ].sort((a, b) => a.at.getTime() - b.at.getTime());

        return ok({ events, request: { id: detail.request.id, status: detail.request.status } });
      }

      case "documents": {
        return ok({
          items: detail.documents.map((d) => ({
            id: d.id,
            title: d.title,
            documentType: d.documentType,
            fileName: d.fileName,
            sizeBytes: d.sizeBytes,
            version: d.version,
            isCurrent: d.isCurrent,
            mimeType: d.mimeType,
            note: d.note,
            createdAt: d.createdAt,
            downloadUrl: `/api/v1/documents/${d.id}/download`,
          })),
        });
      }

      case "budget": {
        if (!admin && detail.request.userId !== user.id) {
          throw new ApiError(403, "Anda tidak berhak melihat informasi anggaran ini");
        }
        return ok({ budget: detail.budget });
      }

      case "comments": {
        const items = detail.comments
          .filter((c) => admin || !c.isInternal)
          .map((c) => ({
            id: c.id,
            authorName: c.authorName ?? "Sistem",
            body: c.body,
            isInternal: c.isInternal,
            createdAt: c.createdAt,
          }));
        return ok({ items });
      }

      case "requirements":
        return ok({ items: detail.requirements });

      case "issues": {
        const settings = await getSettings();
        const issues = await evaluateBusinessRules(buildRuleContext(detail), settings);
        return ok({ issues, settings });
      }

      default:
        throw new ApiError(404, "Endpoint tidak ditemukan");
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}

function buildRuleContext(detail: Awaited<ReturnType<typeof getRequestDetail>>) {
  return {
    requestType: detail.request.requestType,
    activityType: detail.activity?.activityType ?? null,
    startDate: detail.activity?.startDate ?? null,
    endDate: detail.activity?.endDate ?? null,
    participantCount: detail.activity?.participantCount ?? 0,
    speakerStatus: detail.activity?.speakerStatus ?? null,
    picName: detail.activity?.picName ?? null,
    hasCommittee: detail.committees.some((c) => c.members.length > 0),
    hasProposalOrTor: detail.documents.some((d) => d.isCurrent && ["PROPOSAL", "TOR"].includes(d.documentType)),
    hasException: Boolean(detail.request.exceptionReason),
    bookings: detail.bookings.map((b) => ({
      roomId: b.booking.roomId,
      bookingDate: String(b.booking.bookingDate).slice(0, 10),
      startTime: String(b.booking.startTime).slice(0, 5),
      endTime: String(b.booking.endTime).slice(0, 5),
      participantCount: b.booking.participantCount,
    })),
  };
}

/* ---------------------------------- POST --------------------------------- */

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id, action } = await ctx.params;

    switch (action) {
      case "submit": {
        const user = await requireAuth();
        const body = await req.json().catch(() => ({}));
        const parsed = z
          .object({ exceptionReason: z.string().optional(), force: z.boolean().optional() })
          .parse(body ?? {});
        const result = await submitRequest(user, id, parsed);
        return ok({ ...result, message: "Pengajuan berhasil dikirim" });
      }

      case "cancel": {
        const user = await requireAuth();
        const body = await req.json().catch(() => ({}));
        const parsed = z.object({ reason: z.string().trim().min(5, "Alasan pembatalan minimal 5 karakter") }).parse(body ?? {});
        await cancelRequest(user, id, parsed.reason, isAdminRole(user));
        return ok({ message: "Pengajuan berhasil dibatalkan dan slot ruangan dilepaskan" });
      }

      case "comments": {
        const { user, admin } = await loadAndAuthorize(id);
        const body = await parseBody(commentSchema, req);
        const [inserted] = await db
          .insert(requestComments)
          .values({
            requestId: id,
            authorId: user.id,
            authorName: user.fullName,
            body: body.body,
            isInternal: body.isInternal && admin,
          })
          .returning();
        await logActivity({
          actorId: user.id,
          actorName: user.fullName,
          action: "request.comment",
          entityType: "request",
          entityId: id,
          description: "Menambahkan komentar pada pengajuan",
        });
        return ok({ comment: inserted, message: "Komentar berhasil ditambahkan" }, 201);
      }

      case "documents": {
        const { user } = await loadAndAuthorize(id);
        const form = await req.formData();
        const meta = documentMetaSchema.parse({
          documentType: String(form.get("documentType") ?? "LAINNYA"),
          title: String(form.get("title") ?? "Dokumen"),
          note: String(form.get("note") ?? ""),
        });
        const file = form.get("file");
        if (!(file instanceof File)) throw new ApiError(400, "Berkas dokumen tidak ditemukan pada permintaan");

        const settings = await getSettings();
        const stored = await storeUploadedFile(file, id, settings.maxUploadSizeMb);

        const [previousVersion] = await db
          .select({ version: documents.version })
          .from(documents)
          .where(
            and(
              eq(documents.requestId, id),
              eq(documents.documentType, meta.documentType),
              eq(documents.title, meta.title),
            ),
          )
          .orderBy(desc(documents.version))
          .limit(1);

        const nextVersion = (previousVersion?.version ?? 0) + 1;

        // Versioning: dokumen lama TIDAK dihapus, hanya ditandai bukan versi aktif.
        await db
          .update(documents)
          .set({ isCurrent: false })
          .where(
            and(
              eq(documents.requestId, id),
              eq(documents.documentType, meta.documentType),
              eq(documents.title, meta.title),
            ),
          );

        const [inserted] = await db
          .insert(documents)
          .values({
            requestId: id,
            uploadedById: user.id,
            documentType: meta.documentType,
            title: meta.title,
            fileName: stored.fileName,
            filePath: stored.filePath,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            checksum: stored.checksum,
            version: nextVersion,
            isCurrent: true,
            note: meta.note || null,
          })
          .returning();

        await logActivity({
          actorId: user.id,
          actorName: user.fullName,
          action: "document.upload",
          entityType: "document",
          entityId: inserted.id,
          description: `Mengunggah ${meta.documentType} "${meta.title}" versi ${nextVersion}`,
        });

        return ok({ document: inserted, message: `Dokumen versi ${nextVersion} berhasil diunggah` }, 201);
      }

      default:
        throw new ApiError(404, "Endpoint tidak ditemukan");
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}

/* ---------------------------------- PUT ---------------------------------- */

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const { id, action } = await ctx.params;

    if (action === "budget") {
      const { user, admin, detail } = await loadAndAuthorize(id);
      const body = await parseBody(budgetSchema, req);
      if (!admin) {
        // Pengusul tidak boleh mengubah status persetujuan anggaran secara sepihak
        const locked = ["approvedAmount", "realizedAmount"] as const;
        void locked;
        if (detail.budget && detail.budget.fundStatus === "APPROVED") {
          throw new ApiError(403, "Anggaran sudah disetujui. Perubahan hanya dapat dilakukan administrator.");
        }
        body.fundStatus = detail.budget?.fundStatus === "APPROVED" ? "APPROVED" : body.fundStatus;
        body.approvedAmount = undefined;
        body.realizedAmount = undefined;
      }

      const values = {
        fundingSource: body.fundingSource || null,
        fundStatus: body.fundStatus,
        estimatedAmount: String(body.estimatedAmount ?? 0),
        requestedAmount: String(body.requestedAmount ?? 0),
        approvedAmount: String(body.approvedAmount ?? detail.budget?.approvedAmount ?? "0"),
        realizedAmount: String(body.realizedAmount ?? detail.budget?.realizedAmount ?? "0"),
        notes: body.notes || null,
        updatedById: user.id,
        updatedAt: new Date(),
        approvedAt: admin && typeof body.approvedAmount === "number" ? new Date() : (detail.budget?.approvedAt ?? null),
      };

      if (detail.budget) {
        await db.update(budgets).set(values).where(eq(budgets.requestId, id));
      } else {
        await db.insert(budgets).values({ ...values, requestId: id });
      }

      await logActivity({
        actorId: user.id,
        actorName: user.fullName,
        action: "budget.update",
        entityType: "request",
        entityId: id,
        description: `Memperbarui informasi anggaran (status dana: ${body.fundStatus})`,
      });

      const [saved] = await db.select().from(budgets).where(eq(budgets.requestId, id)).limit(1);
      return ok({ budget: saved, message: "Informasi anggaran berhasil disimpan" });
    }

    if (action === "requirements") {
      const { user, admin } = await loadAndAuthorize(id);
      const body = z.object({ items: z.array(requirementInputSchema).max(40) }).parse(await req.json());
      if (!admin) {
        const [request] = await db.select({ status: requests.status }).from(requests).where(eq(requests.id, id)).limit(1);
        if (request && !["DRAFT", "REVISION_REQUIRED"].includes(request.status)) {
          throw new ApiError(403, "Kebutuhan kegiatan hanya dapat diubah saat draft atau masa revisi");
        }
      }
      await db.transaction(async (tx) => {
        await tx.delete(activityRequirements).where(eq(activityRequirements.requestId, id));
        for (const item of body.items) {
          await tx.insert(activityRequirements).values({
            requestId: id,
            requirementType: item.requirementType,
            quantity: item.quantity,
            unit: item.unit || null,
            details: item.details ?? null,
            notes: item.notes || null,
            status: "PENDING",
          });
        }
      });
      await logActivity({
        actorId: user.id,
        actorName: user.fullName,
        action: "requirements.update",
        entityType: "request",
        entityId: id,
        description: `Memperbarui ${body.items.length} kebutuhan kegiatan`,
      });
      const items = await db
        .select()
        .from(activityRequirements)
        .where(eq(activityRequirements.requestId, id))
        .orderBy(asc(activityRequirements.requirementType));
      return ok({ items, message: "Kebutuhan kegiatan berhasil disimpan" });
    }

    throw new ApiError(404, "Endpoint tidak ditemukan");
  } catch (error) {
    return toErrorResponse(error);
  }
}
