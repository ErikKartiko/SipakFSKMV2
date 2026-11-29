"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellOff, CheckCheck, Loader2, RefreshCw } from "lucide-react";
import { Badge, Button, Card, CardBody, EmptyState, PageHeader } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { cn, formatTanggalWaktu, relativeTime } from "@/lib/utils";

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  message: string | null;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
};

export default function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/notifications?limit=50${filter === "unread" ? "&unread=true" : ""}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { data: { items: NotificationRow[]; unread: number } };
        setItems(json.data.items ?? []);
        setUnread(json.data.unread ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAll = async () => {
    const res = await fetch("/api/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read" }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
      toast.success("Seluruh notifikasi ditandai telah dibaca");
    }
  };

  const markOne = async (id: string) => {
    await fetch("/api/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_read", id }),
    });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifikasi"
        description="Pemberitahuan status pengajuan, verifikasi ruangan, perubahan jadwal, dan penugasan."
        breadcrumb={<span>Dashboard <span className="mx-1">/</span> <span className="font-semibold text-slate-700">Notifikasi</span></span>}
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="size-4" />
              Muat ulang
            </Button>
            <Button onClick={markAll} disabled={unread === 0}>
              <CheckCheck className="size-4" />
              Tandai semua dibaca ({unread})
            </Button>
          </>
        }
      />

      <div className="flex gap-2">
        {(["all", "unread"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg px-3.5 py-2 text-sm font-semibold transition",
              filter === f ? "bg-brand-700 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
            )}
          >
            {f === "all" ? "Semua" : "Belum dibaca"}
          </button>
        ))}
      </div>

      <Card>
        <CardBody className="p-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" /> Memuat notifikasi…
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<BellOff className="size-6" />}
              title="Tidak ada notifikasi"
              description={filter === "unread" ? "Semua notifikasi Anda sudah dibaca." : "Notifikasi akan muncul ketika pengajuan Anda diproses administrator."}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id} className={cn("px-5 py-4 transition", !n.isRead && "bg-brand-50/40")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Bell className={cn("size-4 shrink-0", n.isRead ? "text-slate-400" : "text-brand-600")} />
                        <p className="text-sm font-bold text-slate-900">{n.title}</p>
                        {!n.isRead ? <Badge tone="blue">Baru</Badge> : null}
                      </div>
                      {n.message ? <p className="mt-1 text-sm leading-relaxed text-slate-600">{n.message}</p> : null}
                      <p className="mt-1.5 text-xs text-slate-400">
                        {formatTanggalWaktu(n.createdAt)} WIB · {relativeTime(n.createdAt)} · {n.type}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {n.linkUrl ? (
                        <Link href={n.linkUrl}>
                          <Button size="sm" variant="secondary" onClick={() => void markOne(n.id)}>
                            Buka
                          </Button>
                        </Link>
                      ) : null}
                      {!n.isRead ? (
                        <Button size="sm" variant="ghost" onClick={() => void markOne(n.id)}>
                          Tandai dibaca
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
