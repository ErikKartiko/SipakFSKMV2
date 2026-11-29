"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Inbox, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, EmptyState, Input, Skeleton } from "@/components/ui/primitives";

export type Column<T> = {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  value?: (row: T) => string | number | null | undefined;
  sortable?: boolean;
  className?: string;
  headerClassName?: string;
  align?: "left" | "center" | "right";
  hideOnMobile?: boolean;
};

type SortState = { key: string; dir: "asc" | "desc" } | null;

export function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  rowKey,
  loading = false,
  searchPlaceholder = "Cari data…",
  searchable = true,
  searchKeys,
  pageSize = 10,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data akan muncul di sini setelah tersimpan.",
  emptyAction,
  onRowClick,
  toolbar,
  className,
  dense = false,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  searchPlaceholder?: string;
  searchable?: boolean;
  searchKeys?: string[];
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
  toolbar?: ReactNode;
  className?: string;
  dense?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!query.trim() || !searchable) return rows;
    const needle = query.toLowerCase();
    const keys = searchKeys ?? columns.map((c) => c.key);
    return rows.filter((row) =>
      keys.some((key) => {
        const value = row[key];
        return value !== null && value !== undefined && String(value).toLowerCase().includes(needle);
      }),
    );
  }, [rows, query, searchable, searchKeys, columns]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const column = columns.find((c) => c.key === sort.key);
    const getter = column?.value ?? ((row: T) => row[sort.key] as string | number);
    return [...filtered].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      const an = av === null || av === undefined ? "" : av;
      const bn = bv === null || bv === undefined ? "" : bv;
      if (typeof an === "number" && typeof bn === "number") {
        return sort.dir === "asc" ? an - bn : bn - an;
      }
      const cmp = String(an).localeCompare(String(bn), "id");
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sort, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleSort = (key: string) => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
    setPage(1);
  };

  if (loading) {
    return (
      <div className={cn("rounded-xl border border-slate-200 bg-white p-4", className)}>
        <Skeleton className="h-10 w-full" />
        <div className="mt-3 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border border-slate-200 bg-white card-shadow", className)}>
      {searchable || toolbar ? (
        <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          {searchable ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="pl-9"
                aria-label="Pencarian tabel"
              />
            </div>
          ) : (
            <div />
          )}
          {toolbar ? <div className="flex flex-wrap items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-6" />}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : pageRows.length === 0 ? (
        <EmptyState
          icon={<Search className="size-6" />}
          title="Tidak ada hasil yang cocok"
          description={`Tidak ada data yang sesuai dengan kata kunci "${query}".`}
          action={
            <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
              Reset pencarian
            </Button>
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className={cn(
                        "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600",
                        column.align === "right" && "text-right",
                        column.align === "center" && "text-center",
                        column.hideOnMobile && "hidden md:table-cell",
                        column.headerClassName,
                      )}
                    >
                      {column.sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className="inline-flex items-center gap-1.5 transition hover:text-brand-700 focus-ring"
                        >
                          {column.header}
                          {sort?.key === column.key ? (
                            sort.dir === "asc" ? (
                              <ArrowUp className="size-3.5" />
                            ) : (
                              <ArrowDown className="size-3.5" />
                            )
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-40" />
                          )}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, index) => (
                  <tr
                    key={rowKey(row, index)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      "border-b border-slate-100 last:border-0 transition",
                      onRowClick && "cursor-pointer hover:bg-brand-50/40",
                    )}
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          dense ? "px-4 py-2" : "px-4 py-3",
                          "align-middle text-slate-700",
                          column.align === "right" && "text-right",
                          column.align === "center" && "text-center",
                          column.hideOnMobile && "hidden md:table-cell",
                          column.className,
                        )}
                      >
                        {column.render ? column.render(row) : String(row[column.key] ?? "-")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
              <p>
                Menampilkan {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sorted.length)} dari{" "}
                <strong className="text-slate-800">{sorted.length}</strong> data
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="px-2 font-semibold text-slate-700">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
