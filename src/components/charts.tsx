"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui/primitives";
import { formatAngka, formatRupiah } from "@/lib/utils";

const PALETTE = ["#1d3d76", "#3461b0", "#5580c8", "#84a3db", "#0f766e", "#b45309", "#7c3aed", "#be123c", "#4d7c0f", "#0369a1"];

export function BarChartCard({
  title,
  description,
  data,
  xKey,
  series,
  height = 280,
  currency = false,
}: {
  title: string;
  description?: string;
  data: Record<string, unknown>[];
  xKey: string;
  series: { key: string; label: string; color?: string }[];
  height?: number;
  currency?: boolean;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>
        {data.length === 0 ? (
          <EmptyState title="Belum ada data" description="Grafik akan tampil setelah data tersedia." className="py-10" />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer>
              <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (currency ? `${Math.round(Number(v) / 1_000_000)}jt` : formatAngka(v))}
                />
                <Tooltip
                  formatter={(value: any, name: any) => [
                    currency ? formatRupiah(Number(value)) : formatAngka(Number(value)),
                    name,
                  ]}
                  contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {series.map((s, i) => (
                  <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? PALETTE[i % PALETTE.length]} radius={[4, 4, 0, 0]} maxBarSize={44} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export function PieChartCard({
  title,
  description,
  data,
  height = 280,
}: {
  title: string;
  description?: string;
  data: { name: string; value: number }[];
  height?: number;
}) {
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <Card>
      <CardHeader title={title} description={description ?? `Total ${formatAngka(total)} item`} />
      <CardBody>
        {data.length === 0 ? (
          <EmptyState title="Belum ada data" description="Distribusi akan tampil setelah data tersedia." className="py-10" />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="45%" outerRadius="75%" paddingAngle={2}>
                  {data.map((_, index) => (
                    <Cell key={index} fill={PALETTE[index % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any, name: any) => [formatAngka(Number(value)), name]} contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export function LineChartCard({
  title,
  description,
  data,
  xKey,
  series,
  height = 260,
  currency = false,
}: {
  title: string;
  description?: string;
  data: Record<string, unknown>[];
  xKey: string;
  series: { key: string; label: string; color?: string }[];
  height?: number;
  currency?: boolean;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>
        {data.length === 0 ? (
          <EmptyState title="Belum ada data" description="Tren akan tampil setelah data tersedia." className="py-10" />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer>
              <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={(v) => (currency ? `${Math.round(Number(v) / 1_000_000)}jt` : formatAngka(v))} />
                <Tooltip
                  formatter={(value: any, name: any) => [currency ? formatRupiah(Number(value)) : formatAngka(Number(value)), name]}
                  contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {series.map((s, i) => (
                  <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color ?? PALETTE[i % PALETTE.length]} strokeWidth={2.5} dot={{ r: 3 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
