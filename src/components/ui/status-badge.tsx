import { Badge } from "@/components/ui/primitives";
import { REQUEST_TYPES, ROOM_TYPES } from "@/lib/constants";
import {
  BOOKING_STATUS_META,
  FUND_STATUS_META,
  REQUIREMENT_STATUS_META,
  STATUS_META,
  TASK_STATUS_META,
  type RequestStatus,
} from "@/lib/workflows/status";

export function RequestStatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[status as RequestStatus] ?? { label: status, tone: "slate" as const };
  return (
    <Badge tone={meta.tone} dot className={className}>
      {meta.label}
    </Badge>
  );
}

export function BookingStatusBadge({ status }: { status: string }) {
  const meta = BOOKING_STATUS_META[status as keyof typeof BOOKING_STATUS_META] ?? {
    label: status,
    tone: "slate" as const,
  };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function FundStatusBadge({ status }: { status: string }) {
  const meta = FUND_STATUS_META[status] ?? { label: status, tone: "slate" as const };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function TaskStatusBadge({ status }: { status: string }) {
  const meta = TASK_STATUS_META[status] ?? { label: status, tone: "slate" as const };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function RequirementStatusBadge({ status }: { status: string }) {
  const meta = REQUIREMENT_STATUS_META[status] ?? { label: status, tone: "slate" as const };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function RoomStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: "green" | "slate" | "amber" }> = {
    ACTIVE: { label: "Aktif", tone: "green" },
    INACTIVE: { label: "Nonaktif", tone: "slate" },
    MAINTENANCE: { label: "Pemeliharaan", tone: "amber" },
  };
  const meta = map[status] ?? { label: status, tone: "slate" as const };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function RequestTypeBadge({ type }: { type: string }) {
  const meta = REQUEST_TYPES.find((t) => t.code === type);
  return <Badge tone="blue">{meta?.short ?? type}</Badge>;
}

export function RoomTypeBadge({ type }: { type: string }) {
  const meta = ROOM_TYPES.find((t) => t.code === type);
  return <Badge tone="slate">{meta?.label ?? type}</Badge>;
}

export function TaskPriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, { label: string; tone: "slate" | "blue" | "amber" | "red" }> = {
    RENDAH: { label: "Rendah", tone: "slate" },
    NORMAL: { label: "Normal", tone: "blue" },
    TINGGI: { label: "Tinggi", tone: "amber" },
    MENDESAK: { label: "Mendesak", tone: "red" },
  };
  const meta = map[priority] ?? { label: priority, tone: "slate" as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
