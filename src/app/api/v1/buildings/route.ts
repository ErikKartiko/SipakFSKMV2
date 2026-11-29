import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { buildings } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, toErrorResponse } from "@/lib/api";
import { listBuildings } from "@/services/rooms.service";
import { buildingSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok({ items: await listBuildings() });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"]);
    const body = await parseBody(buildingSchema, req);
    const [existing] = await db.select({ id: buildings.id }).from(buildings).where(eq(buildings.code, body.code)).limit(1);
    if (existing) throw new ApiError(409, `Kode gedung ${body.code} sudah digunakan`);

    const [building] = await db.insert(buildings).values(body).returning();
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "building.create",
      entityType: "building",
      entityId: building.id,
      description: `Menambah gedung ${building.name}`,
    });
    return ok({ building, message: "Gedung berhasil ditambahkan" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
