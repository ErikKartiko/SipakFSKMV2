"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  User as UserIcon,
  X,
} from "lucide-react";
import { cn, formatAngka, initials, relativeTime } from "@/lib/utils";
import { visibleNavGroups } from "@/lib/navigation";
import type { RoleCode } from "@/lib/constants";
import { APP_NAME, FACULTY, ROLES, UNIVERSITY } from "@/lib/constants";

export type ShellUser = {
  id: string;
  fullName: string;
  email: string;
  nipNim: string | null;
  departmentName: string | null;
  roles: RoleCode[];
};

type NotificationRow = {
  id: string;
  title: string;
  message: string | null;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
};

export function AppShell({
  user,
  unreadCount = 0,
  children,
}: {
  user: ShellUser;
  unreadCount?: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(unreadCount);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setBellOpen(false);
    setUserOpen(false);
  }, [pathname]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/notifications?limit=6", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data: { items: NotificationRow[]; unread: number };
      };
      setNotifications(json.data.items ?? []);
      setUnread(json.data.unread ?? 0);
    } catch {
      /* notifikasi bersifat opsional pada shell */
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    const interval = window.setInterval(loadNotifications, 60_000);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  const groups = useMemo(() => visibleNavGroups(user.roles), [user.roles]);
  const roleLabels = useMemo(
    () =>
      user.roles
        .map((r) => ROLES.find((x) => x.code === r)?.name ?? r)
        .join(" · "),
    [user.roles],
  );

  const markAllRead = async () => {
    const res = await fetch("/api/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read" }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    }
  };

  const logout = async () => {
    setLoggingOut(true);
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col bg-brand-900 text-white lg:flex">
        <SidebarContent
          groups={groups}
          pathname={pathname}
          user={user}
          roleLabels={roleLabels}
          onLogout={logout}
          loggingOut={loggingOut}
        />
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col overflow-y-auto bg-brand-900 text-white shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm font-bold tracking-wide">MENU NAVIGASI</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                aria-label="Tutup menu navigasi"
              >
                <X className="size-5" />
              </button>
            </div>
            <SidebarContent
              groups={groups}
              pathname={pathname}
              user={user}
              roleLabels={roleLabels}
              onLogout={logout}
              loggingOut={loggingOut}
            />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-72">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center gap-2 px-3 sm:px-5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="size-5" />
            </button>

            <div className="hidden min-w-0 items-center gap-2 text-sm text-slate-500 md:flex">
              <Search className="size-4 text-slate-400" />
              <span className="truncate">
                {FACULTY} — {UNIVERSITY}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Link
                href="/requests/new"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-700 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800 sm:px-4 sm:text-sm"
              >
                <PlusCircle className="size-4" />
                <span className="hidden sm:inline">BUAT PENGAJUAN BARU</span>
                <span className="sm:hidden">PENGAJUAN</span>
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((v) => !v)}
                  className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-100"
                  aria-label="Notifikasi"
                >
                  <Bell className="size-5" />
                  {unread > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {formatAngka(unread > 99 ? 99 : unread)}
                    </span>
                  ) : null}
                </button>

                {bellOpen ? (
                  <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                      <p className="text-sm font-semibold text-slate-800">Notifikasi Terbaru</p>
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-brand-700 hover:underline"
                      >
                        Tandai dibaca
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-slate-500">Belum ada notifikasi.</p>
                      ) : (
                        notifications.map((n) => (
                          <Link
                            key={n.id}
                            href={n.linkUrl ?? "/notifications"}
                            className={cn(
                              "block border-b border-slate-100 px-4 py-3 text-sm transition last:border-0 hover:bg-slate-50",
                              !n.isRead && "bg-brand-50/50",
                            )}
                          >
                            <p className="font-semibold text-slate-800">{n.title}</p>
                            {n.message ? <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.message}</p> : null}
                            <p className="mt-1 text-[11px] text-slate-400">{relativeTime(n.createdAt)}</p>
                          </Link>
                        ))
                      )}
                    </div>
                    <Link
                      href="/notifications"
                      className="block bg-slate-50 px-4 py-2.5 text-center text-xs font-semibold text-brand-700 hover:bg-slate-100"
                    >
                      Lihat semua notifikasi
                    </Link>
                  </div>
                ) : null}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-lg p-1.5 transition hover:bg-slate-100"
                  aria-label="Menu akun"
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">
                    {initials(user.fullName)}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-[10rem] truncate text-sm font-semibold text-slate-800">
                      {user.fullName}
                    </span>
                    <span className="block max-w-[10rem] truncate text-[11px] text-slate-500">{roleLabels}</span>
                  </span>
                </button>

                {userOpen ? (
                  <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                    <div className="border-b border-slate-200 px-4 py-3">
                      <p className="truncate text-sm font-semibold text-slate-800">{user.fullName}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {user.nipNim ? `${user.nipNim} · ` : ""}
                        {user.departmentName ?? "FASILKOM UNEJ"}
                      </p>
                    </div>
                    <Link
                      href="/profile"
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-slate-50"
                    >
                      <UserIcon className="size-4 text-slate-500" />
                      Profil Saya
                    </Link>
                    <button
                      type="button"
                      onClick={logout}
                      disabled={loggingOut}
                      className="flex w-full items-center gap-2 border-t border-slate-200 px-4 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                    >
                      <LogOut className="size-4" />
                      {loggingOut ? "Keluar…" : "Keluar"}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-3 py-5 sm:px-5 sm:py-7">{children}</main>

        <footer className="mx-auto w-full max-w-[1400px] px-5 pb-8 pt-2 text-center text-xs text-slate-400">
          {APP_NAME} — {FACULTY} {UNIVERSITY} · Zona waktu Asia/Jakarta (WIB)
        </footer>
      </div>
    </div>
  );
}

function SidebarContent({
  groups,
  pathname,
  user,
  roleLabels,
  onLogout,
  loggingOut,
}: {
  groups: ReturnType<typeof visibleNavGroups>;
  pathname: string;
  user: ShellUser;
  roleLabels: string;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  const isActive = (href: string) => {
    const [path] = href.split("?");
    if (href.includes("?")) {
      return pathname === path && typeof window !== "undefined" && window.location.search.includes(href.split("?")[1].split("=")[1] ?? "");
    }
    return pathname === path;
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-lg font-black tracking-tight text-white ring-1 ring-white/20">
          SK
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-wide text-white">{APP_NAME}</p>
          <p className="truncate text-[11px] leading-tight text-white/60">
            {FACULTY}
            <br />
            {UNIVERSITY}
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.title} className="mb-5">
            <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-white/40">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                        active
                          ? "bg-white text-brand-900 shadow-sm"
                          : "text-white/75 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active ? "text-brand-700" : "text-white/60")} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white">
            {initials(user.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-white/60">{roleLabels}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="rounded-md p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Keluar dari aplikasi"
            title="Keluar"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </>
  );
}
