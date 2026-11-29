"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Plus, RefreshCw, Search, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, CardBody, EmptyState, Field, Input, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { extractApiError, useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type ResourceColumn = {
  key: string;
  header: string;
  render?: (row: any) => ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  hideOnMobile?: boolean;
  value?: (row: any) => string | number;
};

export type FilterDef = {
  name: string;
  label: string;
  type: "text" | "select" | "date" | "number";
  options?: { value: string; label: string }[];
  placeholder?: string;
  width?: string;
};

export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "textarea" | "checkbox" | "datetime";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  defaultValue?: any;
  from?: (row: any) => any;
  colSpan?: 1 | 2;
};

export type ActionDef = {
  label: string;
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  url?: string | ((row: any) => string);
  body?: Record<string, any> | ((row: any) => any);
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "success" | "outline" | "ghost";
  size?: "sm" | "md";
  confirm?: string;
  show?: (row: any) => boolean;
  dialog?: {
    title: string;
    description?: string;
    fields: FieldDef[];
    submitLabel?: string;
    transform?: (values: Record<string, any>, row?: any) => Record<string, any>;
  };
};

export function ResourceTable({
  endpoint,
  dataKey = "items",
  columns,
  filters = [],
  create,
  actions = [],
  searchableKeys,
  pageSize = 10,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data akan muncul di sini setelah tersimpan pada basis data.",
  extraQuery,
  toolbar,
  initialFilters = {},
  summary,
  transformRows,
}: {
  endpoint: string;
  dataKey?: string;
  columns: ResourceColumn[];
  filters?: FilterDef[];
  create?: ActionDef;
  actions?: ActionDef[];
  searchableKeys?: string[];
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  extraQuery?: Record<string, string>;
  toolbar?: ReactNode;
  initialFilters?: Record<string, string>;
  summary?: (rows: any[]) => ReactNode;
  transformRows?: (data: any) => any[];
}) {
  const toast = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>(initialFilters);
  const [dialogAction, setDialogAction] = useState<{
    action: ActionDef;
    dialog: NonNullable<ActionDef["dialog"]>;
    row?: any;
  } | null>(null);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      Object.entries(values).forEach(([k, v]) => v && params.set(k, v));
      Object.entries(extraQuery ?? {}).forEach(([k, v]) => params.set(k, v));
      const res = await fetch(`${endpoint}?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await extractApiError(res));
      const json = (await res.json()) as { data: any };
      const list = transformRows ? transformRows(json.data) : (json.data?.[dataKey] ?? []);
      setRows(Array.isArray(list) ? list : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [endpoint, dataKey, values, extraQuery, transformRows]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (action: ActionDef, row?: any, dialogValues?: Record<string, any>) => {
    const url = typeof action.url === "function" ? action.url(row) : (action.url ?? endpoint);
    let payload: any = typeof action.body === "function" ? action.body(row) : { ...(action.body ?? {}) };
    if (dialogValues) {
      payload = {
        ...payload,
        ...(action.dialog?.transform ? action.dialog.transform(dialogValues, row) : dialogValues),
      };
      if (row?.id && payload.id === undefined && action.method !== "POST") payload.id = row.id;
    } else if (row?.id && action.method !== "POST" && payload.id === undefined && !url.includes(row.id)) {
      payload.id = row.id;
    }

    setBusy(true);
    try {
      const res = await fetch(url, {
        method: action.method ?? "POST",
        headers: payload && Object.keys(payload).length ? { "Content-Type": "application/json" } : undefined,
        body: payload && Object.keys(payload).length ? JSON.stringify(payload) : undefined,
      });
      if (!res.ok) {
        toast.error(`${action.label} gagal`, await extractApiError(res));
        return false;
      }
      const json = (await res.json().catch(() => null)) as { data?: { message?: string } } | null;
      toast.success(json?.data?.message ?? `${action.label} berhasil`);
      await load();
      return true;
    } catch {
      toast.error("Gagal terhubung ke server");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openDialog = (action: ActionDef, row?: any) => {
    if (!action.dialog) return;
    const initial: Record<string, any> = {};
    for (const field of action.dialog.fields) {
      initial[field.name] =
        row && field.from
          ? (field.from(row) ?? field.defaultValue ?? "")
          : (field.defaultValue ?? (field.type === "checkbox" ? false : ""));
    }
    setFormValues(initial);
    setDialogAction({ action, dialog: action.dialog, row });
  };

  const handleActionClick = async (action: ActionDef, row?: any) => {
    if (action.dialog) {
      openDialog(action, row);
      return;
    }
    if (action.confirm && !window.confirm(action.confirm)) return;
    await runAction(action, row);
  };

  const tableColumns: Column<any>[] = useMemo(
    () => [
      ...columns.map((c) => ({
        key: c.key,
        header: c.header,
        render: c.render,
        sortable: c.sortable,
        align: c.align,
        hideOnMobile: c.hideOnMobile,
        value: c.value,
      })),
      ...(actions.length
        ? [
            {
              key: "__actions",
              header: "Aksi",
              align: "right" as const,
              render: (row: any) => (
                <div className="flex flex-wrap justify-end gap-1.5">
                  {actions
                    .filter((a) => !a.show || a.show(row))
                    .map((a) => (
                      <Button
                        key={a.label}
                        size="sm"
                        variant={a.variant ?? "secondary"}
                        disabled={busy}
                        onClick={() => void handleActionClick(a, row)}
                      >
                        {a.icon}
                        {a.label}
                      </Button>
                    ))}
                </div>
              ),
            },
          ]
        : []),
    ],
    [columns, actions, busy],
  );

  return (
    <div className="space-y-4">
      {(filters.length > 0 || create || toolbar) && (
        <Card>
          <CardBody className="flex flex-wrap items-end gap-3">
            {filters.map((f) => (
              <div key={f.name} className={cn("w-full", f.width ?? "sm:w-52")}>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">{f.label}</label>
                {f.type === "select" ? (
                  <Select value={values[f.name] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}>
                    <option value="">{f.placeholder ?? "Semua"}</option>
                    {(f.options ?? []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"}
                    value={values[f.name] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                  />
                )}
              </div>
            ))}

            {filters.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => setValues({})}>
                Reset filter
              </Button>
            ) : null}

            <div className="ml-auto flex flex-wrap items-center gap-2">
              {toolbar}
              <Button variant="secondary" size="sm" onClick={() => void load()}>
                <RefreshCw className="size-4" />
                Muat ulang
              </Button>
              {create ? (
                <Button size="sm" onClick={() => void handleActionClick(create)}>
                  <Plus className="size-4" />
                  {create.label}
                </Button>
              ) : null}
            </div>
          </CardBody>
        </Card>
      )}

      {error ? (
        <Alert tone="red" title="Gagal memuat data" icon={<XCircle className="size-4" />}>
          {error}
        </Alert>
      ) : null}

      {summary && rows.length > 0 ? <Card><CardBody>{summary(rows)}</CardBody></Card> : null}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <DataTable
          columns={tableColumns}
          rows={rows.map((r, i) => ({ ...r, __index: i }))}
          rowKey={(r) => String(r.id ?? r.__index)}
          pageSize={pageSize}
          searchPlaceholder="Cari pada hasil…"
          searchable={Boolean(searchableKeys?.length)}
          searchKeys={searchableKeys}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={create ? <Button size="sm" onClick={() => void handleActionClick(create)}><Plus className="size-4" />{create.label}</Button> : undefined}
        />
      )}

      {dialogAction?.dialog ? (
        <Dialog
          open
          onClose={() => setDialogAction(null)}
          title={dialogAction.dialog.title}
          description={dialogAction.dialog.description}
          size="lg"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDialogAction(null)}>
                Batal
              </Button>
              <Button
                loading={busy}
                onClick={async () => {
                  const required = dialogAction.dialog!.fields.filter((f) => f.required && !formValues[f.name]);
                  if (required.length > 0) {
                    toast.error("Lengkapi isian wajib", required.map((f) => f.label).join(", "));
                    return;
                  }
                  const success = await runAction(dialogAction.action, dialogAction.row, formValues);
                  if (success) setDialogAction(null);
                }}
              >
                {dialogAction.dialog.submitLabel ?? "Simpan"}
              </Button>
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {dialogAction.dialog.fields.map((field) => (
              <Field
                key={field.name}
                label={field.label}
                required={field.required}
                hint={field.hint}
                className={field.colSpan === 2 ? "sm:col-span-2" : undefined}
              >
                {field.type === "select" ? (
                  <Select
                    value={formValues[field.name] ?? ""}
                    onChange={(e) => setFormValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  >
                    <option value="">— Pilih —</option>
                    {(field.options ?? []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : field.type === "textarea" ? (
                  <Textarea
                    value={formValues[field.name] ?? ""}
                    onChange={(e) => setFormValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  />
                ) : field.type === "checkbox" ? (
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-slate-300 text-brand-700"
                      checked={Boolean(formValues[field.name])}
                      onChange={(e) => setFormValues((v) => ({ ...v, [field.name]: e.target.checked }))}
                    />
                    Ya
                  </label>
                ) : (
                  <Input
                    type={field.type === "number" ? "number" : field.type === "date" ? "date" : field.type === "datetime" ? "datetime-local" : "text"}
                    value={formValues[field.name] ?? ""}
                    onChange={(e) =>
                      setFormValues((v) => ({
                        ...v,
                        [field.name]: field.type === "number" ? Number(e.target.value) : e.target.value,
                      }))
                    }
                  />
                )}
              </Field>
            ))}
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

export function ResourceSummaryItem({ label, value, tone = "blue" }: { label: string; value: ReactNode; tone?: "blue" | "green" | "amber" | "red" | "slate" }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 text-lg font-bold text-slate-900">{value}</p>
      <Badge tone={tone === "blue" ? "blue" : tone === "green" ? "green" : tone === "amber" ? "amber" : tone === "red" ? "red" : "slate"} className="mt-1 opacity-0">
        .
      </Badge>
    </div>
  );
}

export function SearchHint({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-slate-500">
      <Search className="size-3.5" />
      {children}
    </p>
  );
}

export function EmptyBlock({ title, description }: { title: string; description: string }) {
  return <EmptyState title={title} description={description} />;
}
