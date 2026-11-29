import type { NextRequest } from "next/server";
import { ok, toErrorResponse } from "@/lib/api";
import { getRoomAvailability } from "@/services/rooms.service";
import { availabilityQuerySchema } from "@/lib/validations";
import { todayInJakarta } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** GET /api/v1/rooms/availability?date=YYYY-MM-DD[&buildingId=&minCapacity=] */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const parsed = availabilityQuerySchema
      .extend({ date: availabilityQuerySchema.shape.date.default(todayInJakarta()) })
      .parse({
        date: sp.get("date") ?? todayInJakarta(),
        buildingId: sp.get("buildingId") ?? undefined,
        minCapacity: sp.get("minCapacity") ?? undefined,
      });

    const items = await getRoomAvailability(parsed);
    return ok({ date: parsed.date, items });
  } catch (error) {
    return toErrorResponse(error);
  }
}
