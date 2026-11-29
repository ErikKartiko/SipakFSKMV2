import type { NextRequest } from "next/server";
import { ok, toErrorResponse } from "@/lib/api";
import { getRoomCalendar } from "@/services/rooms.service";
import { addDaysToDate, todayInJakarta } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** GET /api/v1/rooms/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD[&roomId=&buildingId=&status=] */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const from = sp.get("from") ?? todayInJakarta();
    const to = sp.get("to") ?? addDaysToDate(from, 30);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return ok({ error: "Format tanggal harus YYYY-MM-DD" });
    }

    const data = await getRoomCalendar({
      from,
      to,
      roomId: sp.get("roomId") ?? undefined,
      buildingId: sp.get("buildingId") ?? undefined,
      status: sp.get("status") ?? undefined,
    });

    return ok({ from, to, ...data });
  } catch (error) {
    return toErrorResponse(error);
  }
}
