import {
  Archive,
  Bell,
  Building2,
  CalendarDays,
  ClipboardList,
  Coins,
  DoorOpen,
  FileClock,
  FileText,
  FolderKanban,
  Gauge,
  Home,
  LayoutDashboard,
  ListChecks,
  NotebookPen,
  PieChart,
  PlusCircle,
  ScrollText,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { RoleCode } from "@/lib/constants";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  roles?: RoleCode[];
  end?: boolean;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
  roles?: RoleCode[];
};

const ADMIN = ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"] as RoleCode[];
const LEAD = ["LEADERSHIP", "ADMIN", "SUPER_ADMIN"] as RoleCode[];
const ALL: RoleCode[] = [
  "STUDENT",
  "LECTURER",
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "LEADERSHIP",
  "SUPER_ADMIN",
];

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Menu Utama",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: Home, roles: ALL, end: true },
      { label: "Buat Pengajuan", href: "/requests/new", icon: PlusCircle, roles: ALL },
      { label: "Pengajuan Saya", href: "/requests", icon: ClipboardList, roles: ALL },
      { label: "Kalender Ruangan", href: "/calendar", icon: CalendarDays, roles: ALL },
      { label: "Daftar Ruangan", href: "/rooms", icon: DoorOpen, roles: ALL },
      { label: "Dokumen Saya", href: "/documents", icon: FileText, roles: ALL },
      { label: "Notifikasi", href: "/notifications", icon: Bell, roles: ALL },
    ],
  },
  {
    title: "Administrasi",
    roles: ADMIN,
    items: [
      { label: "Dashboard Admin", href: "/admin", icon: LayoutDashboard, roles: ADMIN, end: true },
      { label: "Semua Pengajuan", href: "/admin/requests", icon: FolderKanban, roles: ADMIN },
      { label: "Verifikasi Pengajuan", href: "/admin/requests?status=SUBMITTED", icon: ShieldCheck, roles: ADMIN },
      { label: "Kalender Semua Ruangan", href: "/admin/calendar", icon: CalendarDays, roles: ADMIN },
      { label: "Master Gedung", href: "/admin/buildings", icon: Building2, roles: ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"] },
      { label: "Master Ruangan", href: "/admin/rooms", icon: DoorOpen, roles: ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"] },
      { label: "Anggaran", href: "/admin/budgets", icon: Coins, roles: ADMIN },
      { label: "Kebutuhan Kegiatan", href: "/admin/requirements", icon: ListChecks, roles: ADMIN },
      { label: "Manajemen Dokumen", href: "/admin/documents", icon: Archive, roles: ADMIN },
      { label: "Manajemen Panitia", href: "/admin/committees", icon: Users, roles: ADMIN },
      { label: "Penugasan Internal", href: "/admin/tasks", icon: NotebookPen, roles: ADMIN },
      { label: "Laporan", href: "/admin/reports", icon: PieChart, roles: ADMIN },
    ],
  },
  {
    title: "Pimpinan",
    roles: LEAD,
    items: [
      { label: "Dashboard Pimpinan", href: "/leadership", icon: Gauge, roles: LEAD, end: true },
      { label: "Monitoring Kegiatan", href: "/leadership/activities", icon: ClipboardList, roles: LEAD },
      { label: "Monitoring Anggaran", href: "/leadership/budget", icon: TrendingUp, roles: LEAD },
      { label: "Monitoring Ruangan", href: "/leadership/rooms", icon: DoorOpen, roles: LEAD },
      { label: "Laporan Eksekutif", href: "/leadership/reports", icon: FileClock, roles: LEAD },
    ],
  },
  {
    title: "Sistem",
    roles: ["ADMIN", "SUPER_ADMIN"],
    items: [
      { label: "Manajemen Pengguna", href: "/admin/users", icon: Users, roles: ["ADMIN", "SUPER_ADMIN"] },
      { label: "Pengaturan Sistem", href: "/admin/settings", icon: Settings, roles: ["SUPER_ADMIN"] },
      { label: "Hari Libur", href: "/admin/holidays", icon: CalendarDays, roles: ["SUPER_ADMIN", "ADMIN"] },
      { label: "Audit Trail", href: "/admin/audit", icon: ScrollText, roles: ["SUPER_ADMIN", "ADMIN"] },
    ],
  },
];

export function visibleNavGroups(userRoles: RoleCode[]): NavGroup[] {
  return NAV_GROUPS.map((group) => {
    if (group.roles && !group.roles.some((r) => userRoles.includes(r))) return null;
    const items = group.items.filter((item) => !item.roles || item.roles.some((r) => userRoles.includes(r)));
    if (items.length === 0) return null;
    return { ...group, items };
  }).filter(Boolean) as NavGroup[];
}
