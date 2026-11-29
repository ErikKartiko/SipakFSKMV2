"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TabItem = { key: string; label: ReactNode; icon?: ReactNode; count?: number };

export function Tabs({
  items,
  active,
  onChange,
  className,
}: {
  items: TabItem[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 card-shadow",
        className,
      )}
      role="tablist"
    >
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.key)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition focus-ring",
              isActive ? "bg-brand-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100",
            )}
          >
            {item.icon}
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-bold",
                  isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
