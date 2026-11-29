import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ok, parseBody, requireAuth, toErrorResponse } from "@/lib/api";
import { logActivity } from "@/lib/audit";
import { profileSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuth();
    return ok({ user });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PATCH /api/v1/users/me — pengguna memperbarui profil sendiri. */
export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await parseBody(profileSchema, req);

    const [updated] = await db
      .update(users)
      .set({
        fullName: body.fullName,
        phone: body.phone || null,
        nipNim: body.nipNim || null,
        departmentId: body.departmentId || null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "user.profile.update",
      entityType: "user",
      entityId: user.id,
      description: "Memperbarui data profil",
    });

    return ok({ user: { id: updated.id, fullName: updated.fullName }, message: "Profil berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
