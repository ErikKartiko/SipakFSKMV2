import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { internalTasks, taskHistories } from "@/db/schema";
import { ApiError, ok, requireAuth, toErrorResponse } from "@/lib/api";
import { isAdminRole } from "@/lib/auth/session";
import { taskSchema } from "@/lib/validations";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    await requireAuth();
    const { id } = await ctx.params;
    const [task] = await db.select().from(internalTasks).where(eq(internalTasks.id, id)).limit(1);
    if (!task) throw new ApiError(404, "Tugas tidak ditemukan");
    const history = await db
      .select()
      .from(taskHistories)
      .where(eq(taskHistories.taskId, id))
      .orderBy(taskHistories.createdAt);
    return ok({ task, history });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PATCH status/catatan tugas oleh PIC atau admin. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    const { id } = await ctx.params;
    const body = taskSchema.partial().parse(await req.json());

    const [task] = await db.select().from(internalTasks).where(eq(internalTasks.id, id)).limit(1);
    if (!task) throw new ApiError(404, "Tugas tidak ditemukan");
    if (!isAdminRole(user) && task.assigneeId !== user.id) {
      throw new ApiError(403, "Hanya PIC tugas atau admin yang dapat mengubah tugas ini");
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (body.title !== undefined) patch.title = body.title;
    if (body.description !== undefined) patch.description = body.description || null;
    if (body.taskType !== undefined) patch.taskType = body.taskType;
    if (body.priority !== undefined) patch.priority = body.priority;
    if (body.dueDate !== undefined) patch.dueDate = body.dueDate ? new Date(body.dueDate) : null;
    if (body.assigneeId !== undefined) patch.assigneeId = body.assigneeId || null;
    if (body.notes !== undefined) patch.notes = body.notes || null;
    if (body.status !== undefined) {
      patch.status = body.status;
      patch.completedAt = body.status === "COMPLETED" ? new Date() : null;
    }

    const [updated] = await db.update(internalTasks).set(patch).where(eq(internalTasks.id, id)).returning();

    if (body.status && body.status !== task.status) {
      await db.insert(taskHistories).values({
        taskId: id,
        statusBefore: task.status,
        statusAfter: body.status,
        note: body.notes || null,
        actorId: user.id,
        actorName: user.fullName,
      });
    }

    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "task.update",
      entityType: "internal_task",
      entityId: id,
      description: `Memperbarui tugas "${updated.title}"${body.status ? ` → ${body.status}` : ""}`,
    });

    return ok({ task: updated, message: "Tugas berhasil diperbarui" });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const user = await requireAuth();
    if (!isAdminRole(user)) throw new ApiError(403, "Hanya admin yang dapat menghapus tugas");
    const { id } = await ctx.params;
    await db.delete(internalTasks).where(eq(internalTasks.id, id));
    await logActivity({
      actorId: user.id,
      actorName: user.fullName,
      action: "task.delete",
      entityType: "internal_task",
      entityId: id,
      description: "Menghapus tugas internal",
    });
    return ok({ message: "Tugas berhasil dihapus" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
