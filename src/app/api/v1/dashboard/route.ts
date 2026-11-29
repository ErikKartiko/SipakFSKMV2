import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { buildings, internalTasks, notifications, requests, roomBookings, rooms } from "@/db/schema";
import { ok, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { getAdminDashboardStats, getUserDashboardStats } from "@/services/stats.service";
import { upcomingRequests } from "@/services/requests.service";
import { todayInJakarta } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Statistik dashboard sesuai peran pengguna. */
export async function GET() {
  try {
    const user = await requireAuth();
    const admin = isAdminRole(user);
    const today = todayInJakarta();

    const [summary, upcoming, myNotifications, myBookings, myTasks] = await Promise.all([
      admin ? getAdminDashboardStats() : getUserDashboardStats(user.id),
      upcomingRequests(admin ? undefined : user.id, 6),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, user.id))
        .orderBy(desc(notifications.createdAt))
        .limit(6),
      db
        .select({
          id: roomBookings.id,
          bookingDate: roomBookings.bookingDate,
          startTime: roomBookings.startTime,
          endTime: roomBookings.endTime,
          status: roomBookings.status,
          roomName: rooms.name,
          buildingName: buildings.name,
          requestId: requests.id,
          registrationNumber: requests.registrationNumber,
        })
        .from(roomBookings)
        .innerJoin(rooms, eq(rooms.id, roomBookings.roomId))
        .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
        .innerJoin(requests, eq(requests.id, roomBookings.requestId))
        .where(
          admin
            ? and(gte(roomBookings.bookingDate, today), inArray(roomBookings.status, ["PENDING", "APPROVED"]))
            : and(eq(requests.userId, user.id), gte(roomBookings.bookingDate, today)),
        )
        .orderBy(asc(roomBookings.bookingDate))
        .limit(6),
      db
        .select()
        .from(internalTasks)
        .where(
          admin
            ? inArray(internalTasks.status, ["PENDING", "IN_PROGRESS"])
            : and(eq(internalTasks.assigneeId, user.id), inArray(internalTasks.status, ["PENDING", "IN_PROGRESS"])),
        )
        .orderBy(asc(internalTasks.dueDate))
        .limit(6),
    ]);

    const recentActivity = await db
      .select({
        id: requests.id,
        registrationNumber: requests.registrationNumber,
        status: requests.status,
        updatedAt: requests.updatedAt,
        activityName: sql<string | null>`(SELECT a.name FROM activities a WHERE a.request_id = ${requests.id} LIMIT 1)`,
        proposerName: requests.proposerName,
      })
      .from(requests)
      .where(admin ? undefined : and(eq(requests.userId, user.id), isNull(requests.closedAt)))
      .orderBy(desc(requests.updatedAt))
      .limit(8);

    return ok({
      role: admin ? "admin" : "user",
      summary,
      upcoming,
      notifications: myNotifications,
      bookings: myBookings,
      tasks: myTasks,
      recentActivity,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
