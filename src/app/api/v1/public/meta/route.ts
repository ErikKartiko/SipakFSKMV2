import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { buildings, departments, rooms } from "@/db/schema";
import { ok, toErrorResponse } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import {
  ACTIVITY_TYPE_LABELS,
  APP_NAME,
  FACULTY,
  FUNDING_SOURCES,
  FUND_STATUSES,
  REQUIREMENT_TYPES,
  REQUEST_TYPES,
  ROOM_TYPES,
  SPEAKER_STATUSES,
  UNIVERSITY,
} from "@/lib/constants";
import { listBuildings } from "@/services/rooms.service";

export const dynamic = "force-dynamic";

/**
 * Metadata publik & semi-publik yang dibutuhkan formulir dan halaman awal.
 * Tidak membuka data transaksi maupun data pribadi pengguna.
 */
export async function GET() {
  try {
    const settings = await getSettings();
    const departmentsList = await db
      .select({ id: departments.id, code: departments.code, name: departments.name, type: departments.type })
      .from(departments)
      .orderBy(asc(departments.type), asc(departments.name));
    const buildingsList = await listBuildings();
    const roomList = await db
      .select({
        id: rooms.id,
        code: rooms.code,
        name: rooms.name,
        capacity: rooms.capacity,
        floor: rooms.floor,
        roomType: rooms.roomType,
        buildingId: rooms.buildingId,
        status: rooms.status,
      })
      .from(rooms)
      .where(eq(rooms.status, "ACTIVE"))
      .orderBy(asc(rooms.name));

    return ok({
      app: { name: APP_NAME, faculty: FACULTY, university: UNIVERSITY },
      departments: departmentsList,
      buildings: buildingsList,
      rooms: roomList,
      requestTypes: REQUEST_TYPES,
      activityTypes: Object.entries(ACTIVITY_TYPE_LABELS).map(([code, label]) => ({ code, label })),
      roomTypes: ROOM_TYPES,
      requirementTypes: REQUIREMENT_TYPES,
      fundingSources: FUNDING_SOURCES,
      fundStatuses: FUND_STATUSES,
      speakerStatuses: SPEAKER_STATUSES,
      policies: {
        leadTimeTorDays: settings.leadTimeTorDays,
        leadTimeMeetingDays: settings.leadTimeMeetingDays,
        leadTimeDefaultDays: settings.leadTimeDefaultDays,
        maxUploadSizeMb: settings.maxUploadSizeMb,
        allowedEmailDomains: settings.allowedEmailDomains,
        allowSelfRegistration: settings.allowSelfRegistration,
        requireActivityDocument: settings.requireActivityDocument,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
