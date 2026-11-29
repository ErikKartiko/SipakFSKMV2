import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { activities, activityRequirements, requests } from "@/db/schema";
import { ApiError, ok, requireRole, toErrorResponse } from "@/lib/api";
import { logActivity } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** GET seluruh kebutuhan kegiatan (admin) dengan filter. */
export async function GET(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"]);
    const sp = req.nextUrl.searchParams;
    const conditions = [];
    if (sp.get("requirementType")) conditions.push(eq(activityRequirements.requirementType, sp.get("requirementType")!));
    if (sp.get("status")) conditions.push(inArray(activityRequirements.status, sp.get("status")!.split(",")));
    if (sp.get("requestId")) conditions.push(eq(activityRequirements.requestId, sp.get("requestId")!));

    const items = await db
      .select({
        id: activityRequirements.id,
        requirementType: activityRequirements.requirementType,
        quantity: activityRequirements.quantity,
        unit: activityRequirements.unit,
        details: activityRequirements.details,
        notes: activityRequirements.notes,
        status: activityRequirements.status,
        createdAt: activityRequirements.createdAt,
        requestId: activityRequirements.requestId,
        registrationNumber: requests.registrationNumber,
        requestStatus: requests.status,
        activityName: activities.name,
        startDate: activities.startDate,
      })
      .from(activityRequirements)
      .innerJoin(requests, eq(requests.id, activityRequirements.requestId))
      .leftJoin(activities, eq(activities.requestId, requests.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(activities.startDate), asc(activityRequirements.requirementType))
      .limit(500);

    const summary = await db
      .select({
        requirementType: activityRequirements.requirementType,
        total: sql<number>`COUNT(*)::int`,
        quantity: sql<number>`COALESCE(SUM(${activityRequirements.quantity}),0)::int`,
      })
      .from(activityRequirements)
      .groupBy(activityRequirements.requirementType);

    return ok({ items, summary });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PATCH status pemenuhan kebutuhan oleh admin kegiatan. */
export async function PATCH(req: NextRequest) {
  try {
    const user = await requireRole(["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"]);
    const body = z
      .object({
        id: z.string().uuid(),
        status: z.enum(["PENDING", "READY", "FULFILLED", "REJECTED"]),
        notes: z.string().trim().max(500).optional(),
      })
      .parse(await req.json());

    const [updated] = await db
      .update(activityRequirements)
      .set({
        status: body.status,
        notes: body.notes ?? undefined,
        fulfilledById: user.id,
        updatedAt: new Date(),
      })
      .where(eq(activityRequirements.id, body.id))
      .returning();

    if (!updated) throw new ApiError(404, "Kebutuhan kegiatan tidak ditemukan");

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "requirement.update_status",
      entityType: "activity_requirement",
      entityId: body.id,
      description: `Memperbarui status kebutuhan ${updated.requirementType} menjadi ${body.status}`,
    });

    return ok({ requirement: updated, message: "Status kebutuhan kegiatan diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
