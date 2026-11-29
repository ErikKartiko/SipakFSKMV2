import { and, desc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { ok, requireRole, toErrorResponse } from "@/lib/api";
import { z } from "zod";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  entityType: z.string().optional(),
  action: z.string().optional(),
  entityId: z.string().optional(),
  actorId: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** GET /api/v1/audit-logs — jejak audit seluruh aktivitas penting. */
export async function GET(req: NextRequest) {
  try {
    await requireRole(["SUPER_ADMIN", "ADMIN"]);
    const parsed = querySchema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));

    const conditions = [];
    if (parsed.entityType) conditions.push(eq(activityLogs.entityType, parsed.entityType));
    if (parsed.action) conditions.push(eq(activityLogs.action, parsed.action));
    if (parsed.entityId) conditions.push(eq(activityLogs.entityId, parsed.entityId));
    if (parsed.actorId) conditions.push(eq(activityLogs.actorId, parsed.actorId));
    if (parsed.from) conditions.push(sql`${activityLogs.createdAt} >= ${new Date(`${parsed.from}T00:00:00+07:00`)}`);
    if (parsed.to) conditions.push(sql`${activityLogs.createdAt} <= ${new Date(`${parsed.to}T23:59:59+07:00`)}`);

    const where = conditions.length ? and(...conditions) : undefined;

    const items = await db
      .select()
      .from(activityLogs)
      .where(where)
      .orderBy(desc(activityLogs.createdAt))
      .limit(parsed.pageSize)
      .offset((parsed.page - 1) * parsed.pageSize);

    const entityTypes = await db
      .selectDistinct({ entityType: activityLogs.entityType })
      .from(activityLogs);
    const actions = await db.selectDistinct({ action: activityLogs.action }).from(activityLogs);

    return ok({
      items,
      entityTypes: entityTypes.map((e) => e.entityType),
      actions: actions.map((a) => a.action),
      page: parsed.page,
      pageSize: parsed.pageSize,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
