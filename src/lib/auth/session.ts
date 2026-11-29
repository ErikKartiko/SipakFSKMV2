import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { roles, sessions, userRoles, users, departments } from "@/db/schema";
import type { RoleCode } from "@/lib/constants";
import { sha256 } from "@/lib/auth/password";

export const SESSION_COOKIE = "sipak_session";
const SESSION_TTL_DAYS = 7;

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  nipNim: string | null;
  phone: string | null;
  avatarUrl: string | null;
  userType: string;
  status: string;
  departmentId: string | null;
  departmentName: string | null;
  emailVerifiedAt: Date | null;
  roles: RoleCode[];
};

export async function createSession(
  userId: string,
  meta?: { userAgent?: string; ipAddress?: string },
): Promise<string> {
  const token = sha256(`${userId}:${Date.now()}:${Math.random()}`) + sha256(userId + Date.now());
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
    userAgent: meta?.userAgent?.slice(0, 400) ?? null,
    ipAddress: meta?.ipAddress ?? null,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function requestMeta() {
  const h = await headers();
  return {
    userAgent: h.get("user-agent") ?? undefined,
    ipAddress:
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? undefined,
  };
}

/** Mengambil pengguna aktif dari cookie sesi (memoized per request). */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const rows = await db
    .select({
      user: users,
      departmentName: departments.name,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(departments, eq(departments.id, users.departmentId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (row.user.status !== "ACTIVE") return null;

  const roleRows = await db
    .select({ code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, row.user.id));

  return {
    id: row.user.id,
    email: row.user.email,
    fullName: row.user.fullName,
    nipNim: row.user.nipNim,
    phone: row.user.phone,
    avatarUrl: row.user.avatarUrl,
    userType: row.user.userType,
    status: row.user.status,
    departmentId: row.user.departmentId,
    departmentName: row.departmentName ?? null,
    emailVerifiedAt: row.user.emailVerifiedAt,
    roles: roleRows.map((r) => r.code as RoleCode),
  };
});

export const ADMIN_ROLE_CODES: RoleCode[] = [
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "SUPER_ADMIN",
];

export function hasRole(user: AuthUser, codes: RoleCode | RoleCode[]): boolean {
  const list = Array.isArray(codes) ? codes : [codes];
  return list.some((c) => user.roles.includes(c));
}

export function isAdminRole(user: AuthUser): boolean {
  return hasRole(user, ADMIN_ROLE_CODES);
}

/** Halaman server: lempar ke /login bila belum masuk. */
export async function requireUserPage(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Halaman server: pastikan pengguna punya salah satu role. */
export async function requireRolesPage(codes: RoleCode[]): Promise<AuthUser> {
  const user = await requireUserPage();
  if (!hasRole(user, codes)) redirect("/forbidden");
  return user;
}
