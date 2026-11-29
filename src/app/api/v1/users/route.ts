import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { departments, roles, userRoles, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { logActivity } from "@/lib/audit";
import { userCreateSchema } from "@/lib/validations";
import type { RoleCode } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireRole(["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"]);
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q");
    const page = Math.max(1, Number(sp.get("page") ?? 1));
    const pageSize = Math.min(100, Number(sp.get("pageSize") ?? 20));

    const conditions = [];
    if (q) {
      const like = `%${q}%`;
      conditions.push(or(ilike(users.fullName, like), ilike(users.email, like), ilike(users.nipNim, like)));
    }
    if (sp.get("status")) conditions.push(eq(users.status, sp.get("status")!));
    if (sp.get("userType")) conditions.push(eq(users.userType, sp.get("userType")!));
    if (sp.get("departmentId")) conditions.push(eq(users.departmentId, sp.get("departmentId")!));
    if (sp.get("role")) {
      conditions.push(
        sql`EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${users.id} AND r.code = ${sp.get("role")})`,
      );
    }

    const where = conditions.length ? and(...conditions) : undefined;

    const rows = await db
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
        departmentName: departments.name,
        departmentId: users.departmentId,
        roles: sql<string[]>`COALESCE((SELECT ARRAY_AGG(r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${users.id}), '{}')`,
      })
      .from(users)
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const [countRow] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(users).where(where);

    const [departmentsList, rolesList] = await Promise.all([
      db.select().from(departments).orderBy(asc(departments.name)),
      db.select().from(roles).orderBy(asc(roles.level)),
    ]);

    return ok({
      items: rows.map((r) => ({ ...r, roles: (r.roles ?? []) as RoleCode[] })),
      total: Number(countRow?.total ?? 0),
      page,
      pageSize,
      departments: departmentsList,
      roles: rolesList,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireRole(["SUPER_ADMIN", "ADMIN"]);
    const body = await parseBody(userCreateSchema, req);

    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email)).limit(1);
    if (existing) throw new ApiError(409, "Email sudah terdaftar");

    const [user] = await db
      .insert(users)
      .values({
        email: body.email,
        passwordHash: await hashPassword(body.password),
        fullName: body.fullName,
        nipNim: body.nipNim || null,
        phone: body.phone || null,
        departmentId: body.departmentId || null,
        userType: body.userType,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        mustChangePassword: true,
      })
      .returning();

    const roleRows = await db.select().from(roles).where(inArray(roles.code, body.roles));
    if (roleRows.length !== body.roles.length) {
      throw new ApiError(400, "Terdapat kode role yang tidak dikenal");
    }
    for (const role of roleRows) {
      await db.insert(userRoles).values({ userId: user.id, roleId: role.id }).onConflictDoNothing();
    }

    await logActivity({
      actorId: actor.id,
      actorName: actor.fullName,
      action: "user.create",
      entityType: "user",
      entityId: user.id,
      description: `Membuat akun ${user.email} dengan role ${body.roles.join(", ")}`,
    });

    return ok({ user: { id: user.id, email: user.email }, message: "Akun pengguna berhasil dibuat" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
