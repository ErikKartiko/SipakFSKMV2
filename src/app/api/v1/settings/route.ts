import type { NextRequest } from "next/server";
import { ok, parseBody, requireAuth, requireRole, toErrorResponse } from "@/lib/api";
import { getSettings, saveSettings } from "@/lib/settings";
import { settingsSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";
import { db } from "@/db";
import { emailLogs, holidays } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** GET konfigurasi sistem (untuk pengguna masuk) + data pendukung pengaturan. */
export async function GET() {
  try {
    await requireAuth();
    const settings = await getSettings();
    const holidayList = await db.select().from(holidays).orderBy(holidays.holidayDate);
    const emailLogList = await db.select().from(emailLogs).orderBy(desc(emailLogs.createdAt)).limit(25);
    return ok({ settings, holidays: holidayList, emailLogs: emailLogList });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT konfigurasi sistem — hanya Super Admin. */
export async function PUT(req: NextRequest) {
  try {
    const user = await requireRole(["SUPER_ADMIN"]);
    const body = await parseBody(settingsSchema, req);
    const settings = await saveSettings(body, user.id);

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "settings.update",
      entityType: "system_settings",
      description: "Memperbarui konfigurasi sistem",
      metadata: { changed: Object.keys(body) },
    });

    return ok({ settings, message: "Konfigurasi sistem berhasil disimpan" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
