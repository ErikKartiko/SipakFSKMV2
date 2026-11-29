import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  let unread = 0;
  try {
    const [row] = await db
      .select({ total: sql<number>`COUNT(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));
    unread = Number(row?.total ?? 0);
  } catch {
    unread = 0;
  }

  return (
    <AppShell
      user={{
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        nipNim: user.nipNim,
        departmentName: user.departmentName,
        roles: user.roles,
      }}
      unreadCount={unread}
    >
      {children}
    </AppShell>
  );
}
