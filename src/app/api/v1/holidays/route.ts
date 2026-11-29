import { asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { holidays } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { holidaySchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await db.select().from(holidays).orderBy(asc(holidays.holidayDate));
    return ok({ items });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["SUPER_ADMIN", "ADMIN"]);
    const body = await parseBody(holidaySchema, req);
    const [existing] = await db
      .select()
      .from(holidays)
      .where(eq(holidays.holidayDate, body.holidayDate))
      .limit(1);
    if (existing) throw new ApiError(409, `Tanggal ${body.holidayDate} sudah terdaftar sebagai hari libur`);

    const [holiday] = await db.insert(holidays).values(body).returning();
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "holiday.create",
      entityType: "holiday",
      entityId: holiday.id,
      description: `Menambah hari libur ${holiday.holidayDate} — ${holiday.name}`,
    });
    return ok({ holiday, message: "Hari libur berhasil ditambahkan" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireRole(["SUPER_ADMIN", "ADMIN"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new ApiError(400, "Parameter id wajib diisi");
    await db.delete(holidays).where(eq(holidays.id, id));
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "holiday.delete",
      entityType: "holiday",
      entityId: id,
      description: "Menghapus hari libur",
    });
    return ok({ message: "Hari libur berhasil dihapus" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
