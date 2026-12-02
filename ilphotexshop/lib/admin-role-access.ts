import type { UserRole } from "@prisma/client";

export function hasAdminConsoleAccess(role: UserRole) {
  return role === "admin" || role === "super_admin";
}

export function hasSuperAdminOnlyAccess(role: UserRole) {
  return role === "super_admin";
}
