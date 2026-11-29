import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { getCurrentUser, hasRole, type AuthUser } from "@/lib/auth/session";
import type { RoleCode } from "@/lib/constants";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(status: number, message: string, details?: unknown) {
  return NextResponse.json({ success: false, error: message, details }, { status });
}

export function toErrorResponse(error: unknown) {
  if (error instanceof ApiError) return fail(error.status, error.message, error.details);
  if (error instanceof ZodError) {
    return fail(
      400,
      "Data yang dikirim tidak valid",
      error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    );
  }
  const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server";
  // Pelanggaran exclusion constraint / unique constraint dipetakan menjadi 409.
  const pgCode = (error as { code?: string })?.code;
  if (pgCode === "23P01") {
    return fail(409, "Jadwal ruangan bentrok dengan pemesanan lain yang sudah tercatat.");
  }
  if (pgCode === "23505") {
    return fail(409, "Data duplikat terdeteksi pada basis data.");
  }
  if (pgCode === "23503") {
    return fail(400, "Data referensi tidak ditemukan.");
  }
  console.error("[api-error]", message, error);
  return fail(500, "Terjadi kesalahan pada server");
}

export async function parseBody<T extends ZodTypeAny>(
  schema: T,
  req: NextRequest,
): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Body permintaan bukan JSON yang valid");
  }
  return schema.parse(body);
}

export function parsePayload<T extends ZodTypeAny>(
  schema: T,
  payload: unknown,
): z.infer<T> {
  return schema.parse(payload);
}

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Anda harus masuk terlebih dahulu");
  return user;
}

export async function requireRole(codes: RoleCode[]): Promise<AuthUser> {
  const user = await requireAuth();
  if (!hasRole(user, codes)) {
    throw new ApiError(403, "Anda tidak memiliki hak akses untuk melakukan tindakan ini");
  }
  return user;
}

/** Rate limiter in-memory untuk endpoint sensitif (login, reset password, upload). */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(
  key: string,
  limit = 10,
  windowMs = 60_000,
): { success: boolean; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, retryAfter: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return { success: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { success: true, retryAfter: 0 };
}

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}
