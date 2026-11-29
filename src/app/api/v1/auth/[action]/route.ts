import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { departments, passwordResetTokens, roles, userRoles, users } from "@/db/schema";
import {
  ApiError,
  clientIp,
  fail,
  ok,
  parseBody,
  rateLimit,
  requireAuth,
  toErrorResponse,
} from "@/lib/api";
import {
  createSession,
  destroySession,
  getCurrentUser,
  requestMeta,
} from "@/lib/auth/session";
import {
  hashPassword,
  passwordIssues,
  randomToken,
  sha256,
  verifyPassword,
} from "@/lib/auth/password";
import { logActivity } from "@/lib/audit";
import { sendEmail, emailLayout } from "@/lib/notifications";
import { getSettings } from "@/lib/settings";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validations";
import type { RoleCode } from "@/lib/constants";

type Ctx = { params: Promise<{ action: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const { action } = await ctx.params;
    if (action === "me") {
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "Sesi tidak valid atau sudah berakhir");
      return ok({ user });
    }
    throw new ApiError(404, "Endpoint tidak ditemukan");
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { action } = await ctx.params;
  try {
    switch (action) {
      case "login":
        return await handleLogin(req);
      case "logout":
        return await handleLogout();
      case "register":
        return await handleRegister(req);
      case "forgot-password":
        return await handleForgotPassword(req);
      case "reset-password":
        return await handleResetPassword(req);
      case "change-password":
        return await handleChangePassword(req);
      default:
        throw new ApiError(404, "Endpoint tidak ditemukan");
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}

async function handleLogin(req: NextRequest) {
  const ip = clientIp(req);
  const body = await parseBody(loginSchema, req);
  const email = body.email.toLowerCase();

  const limiter = rateLimit(`login:${ip}`, 12, 15 * 60_000);
  const limiterEmail = rateLimit(`login-email:${email}`, 6, 5 * 60_000);
  if (!limiter.success || !limiterEmail.success) {
    throw new ApiError(
      429,
      `Terlalu banyak percobaan masuk. Coba lagi dalam ${Math.max(limiter.retryAfter, limiterEmail.retryAfter)} detik.`,
    );
  }

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) {
    await logActivity({
      action: "auth.login_failed",
      entityType: "user",
      description: `Percobaan masuk dengan email tidak terdaftar: ${email}`,
      ipAddress: ip,
    });
    throw new ApiError(401, "Email atau kata sandi salah");
  }

  const valid = await verifyPassword(body.password, user.passwordHash);
  if (!valid) {
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "auth.login_failed",
      entityType: "user",
      entityId: user.id,
      description: "Kata sandi salah",
      ipAddress: ip,
    });
    throw new ApiError(401, "Email atau kata sandi salah");
  }
  if (user.status !== "ACTIVE") {
    throw new ApiError(403, "Akun Anda tidak aktif. Hubungi Administrator untuk aktivasi.");
  }

  const meta = await requestMeta();
  await createSession(user.id, meta);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
    description: "Berhasil masuk ke sistem",
    ipAddress: ip,
    userAgent: meta.userAgent,
  });

  const current = await getCurrentUser();
  return ok({ user: current, message: `Selamat datang kembali, ${user.fullName}` });
}

async function handleLogout() {
  const user = await getCurrentUser();
  await destroySession();
  if (user) {
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "auth.logout",
      entityType: "user",
      entityId: user.id,
      description: "Keluar dari sistem",
    });
  }
  return ok({ message: "Anda telah keluar dari sistem" });
}

async function handleRegister(req: NextRequest) {
  const settings = await getSettings();
  if (!settings.allowSelfRegistration) {
    throw new ApiError(
      403,
      "Pendaftaran mandiri dinonaktifkan. Akun dibuat oleh Super Admin melalui menu Manajemen Pengguna.",
    );
  }

  const ip = clientIp(req);
  const limiter = rateLimit(`register:${ip}`, 5, 60 * 60_000);
  if (!limiter.success) throw new ApiError(429, "Terlalu banyak percobaan pendaftaran. Coba lagi nanti.");

  const body = await parseBody(registerSchema, req);
  const issues = passwordIssues(body.password);
  if (issues.length > 0) throw new ApiError(400, "Kata sandi tidak memenuhi ketentuan", issues.map((m) => ({ message: m })));

  const domain = body.email.split("@")[1]?.toLowerCase() ?? "";
  const allowed = settings.allowedEmailDomains.map((d) => d.toLowerCase());
  if (allowed.length > 0 && !allowed.some((d) => domain === d || domain.endsWith(`.${d}`))) {
    throw new ApiError(
      400,
      `Domain email tidak diizinkan. Domain yang diterima: ${allowed.join(", ")}`,
    );
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email)).limit(1);
  if (existing) throw new ApiError(409, "Email sudah terdaftar di sistem");

  const [department] = body.departmentCode
    ? await db.select().from(departments).where(eq(departments.code, body.departmentCode)).limit(1)
    : [];

  // Tendik (STAFF) menunggu aktivasi dan penetapan role oleh Super Admin.
  const baseRoleCode: RoleCode | null =
    body.userType === "LECTURER" ? "LECTURER" : body.userType === "STUDENT" ? "STUDENT" : null;
  const assignedRole = baseRoleCode
    ? (await db.select().from(roles).where(eq(roles.code, baseRoleCode)).limit(1))[0] ?? null
    : null;
  if (body.userType !== "STAFF" && !assignedRole) {
    throw new ApiError(500, "Role dasar belum tersedia di sistem. Jalankan seed data.");
  }
  const needsActivation = body.userType === "STAFF" || settings.requireEmailVerification;

  const [user] = await db
    .insert(users)
    .values({
      email: body.email,
      passwordHash: await hashPassword(body.password),
      fullName: body.fullName,
      nipNim: body.nipNim || null,
      phone: body.phone || null,
      departmentId: department?.id ?? null,
      userType: body.userType,
      status: needsActivation ? "PENDING" : "ACTIVE",
      emailVerifiedAt: needsActivation ? null : new Date(),
      mustChangePassword: false,
    })
    .returning();

  if (assignedRole) {
    await db.insert(userRoles).values({ userId: user.id, roleId: assignedRole.id }).onConflictDoNothing();
  }

  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: "auth.register",
    entityType: "user",
    entityId: user.id,
    description: `Pendaftaran akun baru (${body.userType})`,
    ipAddress: ip,
  });

  let emailStatus: "SENT" | "FAILED" | "SKIPPED" = "SKIPPED";
  if (settings.requireEmailVerification) {
    const token = randomToken(24);
    await db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    emailStatus = await sendEmail({
      to: user.email,
      subject: "[SIPAK] Verifikasi Alamat Email Anda",
      html: emailLayout(
        "Verifikasi Email",
        `<p>Terima kasih telah mendaftar di SIPAK FASILKOM.</p>
         <p>Gunakan token berikut untuk memverifikasi email Anda (berlaku 24 jam):</p>
         <p style="font-size:16px;font-weight:700;letter-spacing:.05em">${token}</p>
         <p><a href="${settings.appUrl}/reset-password?token=${token}" style="display:inline-block;background:#264d94;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Verifikasi Email</a></p>`,
        "Akun Anda aktif setelah email diverifikasi.",
      ),
      template: "email_verification",
      entityType: "user",
      entityId: user.id,
    });
  }

  return ok(
    {
      id: user.id,
      email: user.email,
      status: user.status,
      emailStatus,
      message: needsActivation
        ? "Akun dibuat dan menunggu aktivasi/verifikasi. Anda akan diberi tahu melalui email atau oleh Administrator."
        : "Akun berhasil dibuat. Silakan masuk ke sistem.",
    },
    201,
  );
}

async function handleForgotPassword(req: NextRequest) {
  const ip = clientIp(req);
  const limiter = rateLimit(`forgot:${ip}`, 5, 30 * 60_000);
  if (!limiter.success) throw new ApiError(429, "Terlalu banyak permintaan. Coba lagi nanti.");

  const body = await parseBody(forgotPasswordSchema, req);
  const [user] = await db.select().from(users).where(eq(users.email, body.email)).limit(1);

  // Respons tetap sama untuk email yang tidak terdaftar (mencegah user enumeration).
  if (user) {
    const token = randomToken(24);
    await db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const settings = await getSettings();
    await sendEmail({
      to: user.email,
      subject: "[SIPAK] Permintaan Pengaturan Ulang Kata Sandi",
      html: emailLayout(
        "Reset Kata Sandi",
        `<p>Kami menerima permintaan pengaturan ulang kata sandi untuk akun <strong>${user.email}</strong>.</p>
         <p>Gunakan token berikut pada halaman Atur Ulang Kata Sandi (berlaku 1 jam):</p>
         <p style="font-size:16px;font-weight:700;letter-spacing:.05em">${token}</p>
         <p><a href="${settings.appUrl}/reset-password?token=${token}" style="display:inline-block;background:#264d94;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Buka Halaman Reset</a></p>
         <p style="color:#64748b;font-size:12px">Abaikan email ini bila Anda tidak merasa melakukan permintaan tersebut.</p>`,
        "SIPAK FASILKOM tidak pernah meminta kata sandi Anda melalui email.",
      ),
      template: "password_reset",
      entityType: "user",
      entityId: user.id,
    });
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "auth.forgot_password",
      entityType: "user",
      entityId: user.id,
      description: "Permintaan reset kata sandi",
      ipAddress: ip,
    });
  }

  return ok({ message: "Bila email terdaftar, tautan reset kata sandi telah diproses." });
}

async function handleResetPassword(req: NextRequest) {
  const body = await parseBody(resetPasswordSchema, req);
  const tokenHash = sha256(body.token);
  const [record] = await db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.tokenHash, tokenHash))
    .limit(1);

  if (!record) throw new ApiError(400, "Token tidak valid");
  if (record.usedAt) throw new ApiError(400, "Token sudah digunakan. Ajukan permintaan reset baru.");
  if (record.expiresAt < new Date()) throw new ApiError(400, "Token sudah kedaluwarsa");

  const issues = passwordIssues(body.password);
  if (issues.length > 0) throw new ApiError(400, "Kata sandi tidak memenuhi ketentuan", issues.map((m) => ({ message: m })));

  await db.update(users).set({
    passwordHash: await hashPassword(body.password),
    mustChangePassword: false,
    status: "ACTIVE",
    emailVerifiedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(users.id, record.userId));

  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, record.id));
  await db.execute(
    // Semua sesi lama dihapus agar tidak dapat digunakan kembali
    (await import("drizzle-orm")).sql`DELETE FROM sessions WHERE user_id = ${record.userId}`,
  );

  await logActivity({
    actorId: record.userId,
    action: "auth.reset_password",
    entityType: "user",
    entityId: record.userId,
    description: "Kata sandi berhasil diatur ulang",
  });

  return ok({ message: "Kata sandi berhasil diperbarui. Silakan masuk kembali." });
}

async function handleChangePassword(req: NextRequest) {
  const user = await requireAuth();
  const body = await parseBody(changePasswordSchema, req);
  const [row] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (!row) throw new ApiError(404, "Pengguna tidak ditemukan");

  const valid = await verifyPassword(body.currentPassword, row.passwordHash);
  if (!valid) throw new ApiError(400, "Kata sandi lama tidak sesuai");

  const issues = passwordIssues(body.newPassword);
  if (issues.length > 0) throw new ApiError(400, "Kata sandi baru tidak memenuhi ketentuan", issues.map((m) => ({ message: m })));

  await db.update(users).set({
    passwordHash: await hashPassword(body.newPassword),
    mustChangePassword: false,
    updatedAt: new Date(),
  }).where(eq(users.id, user.id));

  await logActivity({
    actorId: user.id,
    actorName: user.fullName,
    action: "auth.change_password",
    entityType: "user",
    entityId: user.id,
    description: "Mengubah kata sandi akun",
  });

  return ok({ message: "Kata sandi berhasil diubah" });
}

export const dynamic = "force-dynamic";
export { fail };
