import { and, desc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { ok, requireAuth, toErrorResponse } from "@/lib/api";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const limit = Math.min(50, Number(req.nextUrl.searchParams.get("limit") ?? 20));
    const unreadOnly = req.nextUrl.searchParams.get("unread") === "true";

    const items = await db
      .select()
      .from(notifications)
      .where(
        unreadOnly
          ? and(eq(notifications.userId, user.id), eq(notifications.isRead, false))
          : eq(notifications.userId, user.id),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(limit);

    const [unreadRow] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));

    return ok({ items, unread: Number(unreadRow?.total ?? 0) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = z
      .object({
        action: z.enum(["mark_read", "mark_all_read"]).default("mark_read"),
        id: z.string().uuid().optional(),
      })
      .parse(await req.json().catch(() => ({})));

    if (body.action === "mark_all_read") {
      await db
        .update(notifications)
        .set({ isRead: true, readAt: new Date() })
        .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));
      return ok({ message: "Seluruh notifikasi ditandai telah dibaca" });
    }

    if (!body.id) return ok({ message: "Tidak ada notifikasi yang diubah" });

    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.id, body.id), eq(notifications.userId, user.id)));

    return ok({ message: "Notifikasi ditandai telah dibaca" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
