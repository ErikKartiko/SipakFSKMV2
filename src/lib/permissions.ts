import type { RoleCode } from "@/lib/constants";

/**
 * Matriks izin (RBAC). Pemeriksaan izin WAJIB dilakukan di sisi server.
 * Kunci = nama kemampuan, nilai = daftar role yang diperbolehkan.
 */
export const PERMISSIONS = {
  "request.create": ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],
  "request.read.own": ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "request.read.all": ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "request.update.own": ["STUDENT", "LECTURER", "ADMIN", "SUPER_ADMIN"],
  "request.cancel.own": ["STUDENT", "LECTURER", "ADMIN", "SUPER_ADMIN"],
  "request.verify": ["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],
  "request.approve": ["ADMIN", "SUPER_ADMIN"],
  "request.reject": ["ADMIN", "SUPER_ADMIN"],
  "request.request_revision": ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"],
  "request.transition": ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"],
  "request.exception": ["ADMIN", "SUPER_ADMIN"],

  "budget.read": ["ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "budget.manage": ["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],

  "room.read": ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "room.manage": ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"],
  "building.manage": ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"],
  "booking.verify": ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"],
  "blackout.manage": ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"],

  "document.upload.own": ["STUDENT", "LECTURER", "ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],
  "document.read.all": ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "document.delete": ["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],

  "task.manage": ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"],
  "task.read.assigned": ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],
  "committee.manage": ["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],

  "report.read": ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "report.export": ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "dashboard.leadership": ["LEADERSHIP", "ADMIN", "SUPER_ADMIN"],
  "dashboard.admin": ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"],

  "user.manage": ["SUPER_ADMIN", "ADMIN"],
  "user.read": ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"],
  "settings.manage": ["SUPER_ADMIN"],
  "audit.read": ["SUPER_ADMIN", "ADMIN"],
} as const satisfies Record<string, readonly RoleCode[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(userRoles: RoleCode[], permission: Permission): boolean {
  const allowed = PERMISSIONS[permission] as readonly string[];
  return userRoles.some((r) => allowed.includes(r));
}

export function canAny(userRoles: RoleCode[], permissions: Permission[]): boolean {
  return permissions.some((p) => can(userRoles, p));
}
