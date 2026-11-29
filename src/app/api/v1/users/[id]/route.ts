import { asc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { departments, roles, userRoles, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { logActivity } from "@/lib/audit";
import { userUpdateSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    await requireRole(["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        nipNim: users.nipNim,
        phone: users.phone,
        userType: users.userType,
        status: users.status,
        emailVerifiedAt: users.emailVerifiedAt,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        departmentId: users.departmentId,
        departmentName: departments.name,
      })
      .from(users)
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(eq(users.id, id))
      .limit(1);
    if (!user) throw new ApiError(404, "Pengguna tidak ditemukan");

    const userRolesRows = await db
      .select({ code: roles.code, name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(userRoles.userId, id));

    return ok({ user, roles: userRolesRows });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const actor = await requireRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await ctx.params;
    const body = await parseBody(userUpdateSchema, req);

    const [existing] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!existing) throw new ApiError(404, "Pengguna tidak ditemukan");

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (body.fullName !== undefined) patch.fullName = body.fullName;
    if (body.nipNim !== undefined) patch.nipNim = body.nipNim || null;
    if (body.phone !== undefined) patch.phone = body.phone || null;
    if (body.departmentId !== undefined) patch.departmentId = body.departmentId || null;
    if (body.userType !== undefined) patch.userType = body.userType;
    if (body.status !== undefined) patch.status = body.status;
    if (body.emailVerified !== undefined) patch.emailVerifiedAt = body.emailVerified ? new Date() : null;
    if (body.password) {
      patch.passwordHash = await hashPassword(body.password);
      patch.mustChangePassword = true;
    }

    const [updated] = await db.update(users).set(patch).where(eq(users.id, id)).returning();

    await logActivity({
      actorId: actor.id,
      actorName: actor.fullName,
      action: "user.update",
      entityType: "user",
      entityId: id,
      description: `Memperbarui akun ${updated.email}`,
      metadata: { fields: Object.keys(patch), statusBefore: existing.status, statusAfter: updated.status },
    });

    if (body.status === "INACTIVE") {
      await db.execute(sql`DELETE FROM sessions WHERE user_id = ${id}`);
    }

    return ok({ user: { id: updated.id, email: updated.email, status: updated.status }, message: "Data pengguna berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const actor = await requireRole(["SUPER_ADMIN"]);
    const { id } = await ctx.params;
    if (id === actor.id) throw new ApiError(400, "Anda tidak dapat menonaktifkan akun sendiri");

    const [updated] = await db
      .update(users)
      .set({ status: "INACTIVE", updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    if (!updated) throw new ApiError(404, "Pengguna tidak ditemukan");

    await db.execute(sql`DELETE FROM sessions WHERE user_id = ${id}`);
    await logActivity({
      actorId: actor.id,
      actorName: actor.fullName,
      action: "user.deactivate",
      entityType: "user",
      entityId: id,
      description: `Menonaktifkan akun ${updated.email}`,
    });

    return ok({ message: "Akun dinonaktifkan dan seluruh sesi diakhiri" });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export { asc };
