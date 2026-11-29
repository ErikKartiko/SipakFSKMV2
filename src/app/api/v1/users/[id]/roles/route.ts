import { eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { roles, userRoles, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { logActivity } from "@/lib/audit";
import { userRolesSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/v1/users/:id/roles — satu pengguna dapat memiliki lebih dari satu role. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const actor = await requireRole(["SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const body = await parseBody(userRolesSchema, req);

    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!user) throw new ApiError(404, "Pengguna tidak ditemukan");

    const roleRows = await db.select().from(roles).where(inArray(roles.code, body.roles));
    if (roleRows.length !== new Set(body.roles).size) {
      throw new ApiError(400, "Terdapat kode role yang tidak dikenal");
    }
    if (id === actor.id && !body.roles.includes("SUPER_ADMIN")) {
      throw new ApiError(400, "Anda tidak dapat menghapus role Super Admin dari akun sendiri");
    }

    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(eq(userRoles.userId, id));
      for (const role of roleRows) {
        await tx.insert(userRoles).values({ userId: id, roleId: role.id });
      }
    });

    await logActivity({
      actorId: actor.id,
      actorName: actor.fullName,
      action: "user.roles.update",
      entityType: "user",
      entityId: id,
      description: `Mengatur role ${user.email} menjadi ${body.roles.join(", ")}`,
      metadata: { roles: body.roles },
    });

    return ok({ roles: body.roles, message: "Role pengguna berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
