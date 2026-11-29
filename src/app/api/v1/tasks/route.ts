import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { internalTasks, requests, taskHistories, users } from "@/db/schema";
import { ok, parseBody, requireAuth, requireRole, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { taskSchema } from "@/lib/validations";
import { createNotifications } from "@/lib/notifications";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const scope = sp.get("scope") === "all" && isAdminRole(user) ? "all" : "mine";
    const conditions = [];
    if (scope === "mine") conditions.push(eq(internalTasks.assigneeId, user.id));
    if (sp.get("status")) conditions.push(inArray(internalTasks.status, sp.get("status")!.split(",")));
    if (sp.get("requestId")) conditions.push(eq(internalTasks.requestId, sp.get("requestId")!));

    const items = await db
      .select({
        id: internalTasks.id,
        title: internalTasks.title,
        taskType: internalTasks.taskType,
        description: internalTasks.description,
        status: internalTasks.status,
        priority: internalTasks.priority,
        dueDate: internalTasks.dueDate,
        notes: internalTasks.notes,
        completedAt: internalTasks.completedAt,
        createdAt: internalTasks.createdAt,
        assigneeId: internalTasks.assigneeId,
        assigneeName: users.fullName,
        requestId: internalTasks.requestId,
        registrationNumber: requests.registrationNumber,
      })
      .from(internalTasks)
      .leftJoin(users, eq(users.id, internalTasks.assigneeId))
      .leftJoin(requests, eq(requests.id, internalTasks.requestId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(internalTasks.dueDate), desc(internalTasks.createdAt))
      .limit(300);

    return ok({ items, scope });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** POST penugasan internal oleh admin. */
export async function POST(req: NextRequest) {
  try {
    const actor = await requireRole(["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"]);
    const body = await parseBody(taskSchema, req);

    const [task] = await db
      .insert(internalTasks)
      .values({
        requestId: body.requestId || null,
        title: body.title,
        taskType: body.taskType,
        description: body.description || null,
        assigneeId: body.assigneeId || null,
        createdById: actor.id,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        priority: body.priority,
        status: "PENDING",
        notes: body.notes || null,
      })
      .returning();

    await db.insert(taskHistories).values({
      taskId: task.id,
      statusBefore: null,
      statusAfter: "PENDING",
      note: "Tugas dibuat",
      actorId: actor.id,
      actorName: actor.fullName,
    });

    if (body.assigneeId) {
      await createNotifications([
        {
          userId: body.assigneeId,
          type: "TASK_ASSIGNED",
          title: "Tugas baru untuk Anda",
          message: `${task.title}${task.dueDate ? ` · tenggat ${task.dueDate.toISOString().slice(0, 10)}` : ""}`,
          linkUrl: "/admin/tasks",
          requestId: body.requestId ?? null,
        },
      ]);
    }

    await logActivity({
      actorId: actor.id,
      actorName: actor.fullName,
      action: "task.create",
      entityType: "internal_task",
      entityId: task.id,
      description: `Membuat tugas internal "${task.title}"`,
    });

    return ok({ task, message: "Tugas internal berhasil dibuat" }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export { sql };
