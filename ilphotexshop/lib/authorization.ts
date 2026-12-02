import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import type { UserRole } from "@prisma/client";
import { authOptions } from "@/lib/auth-options";
import {
  isMerchantPermission,
  expandMerchantPermissions,
  legacyMerchantPermissions,
  type MerchantPermission,
} from "@/lib/merchant-permissions";
import {
  hasAdminConsoleAccess,
  hasSuperAdminOnlyAccess,
} from "@/lib/admin-role-access";

export { hasAdminConsoleAccess };

type LegacyMerchantPermission =
  | "canManageProducts"
  | "canManageOrders"
  | "canManageStaff"
  | "canManageFinancialProfile";

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Authentication is required");
    this.name = "AuthenticationRequiredError";
  }
}

export class AuthorizationDeniedError extends Error {
  constructor() {
    super("You do not have permission to access this resource");
    this.name = "AuthorizationDeniedError";
  }
}

export function assertGrantableMerchantPermissions(
  granted: readonly MerchantPermission[],
  grantable: readonly MerchantPermission[],
) {
  const allowed = new Set(grantable);
  if (granted.some((permission) => !allowed.has(permission))) {
    throw new AuthorizationDeniedError();
  }
}

export const getAuthenticatedUser = cache(async function getAuthenticatedUser() {
  await connection();
  const session = await getServerSession(authOptions);
  const user = session?.user;
  return user?.id && user.role && user.name && user.email
    ? {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      }
    : null;
});

const getMerchantStaffMembership = cache(async function getMerchantStaffMembership(
  userId: string,
) {
  const { prisma } = await import("@/lib/prisma");
  return prisma.merchantStaff.findFirst({
    where: { userId, status: "active" },
    select: {
      merchantId: true,
      role: true,
      canManageProducts: true,
      canManageOrders: true,
      canManageStaff: true,
      canManageFinancialProfile: true,
      customRole: { select: { name: true, permissions: true } },
      merchant: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          archivedAt: true,
          isSuspended: true,
          isAnonymized: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
});

export async function requireAuthenticatedUser() {
  const user = await getAuthenticatedUser();
  if (!user) throw new AuthenticationRequiredError();
  return user;
}

export async function requireSuperAdminPageUser(
  callbackUrl = "/super-admin/dashboard",
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  if (!hasAdminConsoleAccess(user.role)) redirect("/");
  return user;
}

export async function requireSuperAdminOnlyPageUser(
  callbackUrl = "/super-admin/dashboard",
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  if (!hasSuperAdminOnlyAccess(user.role)) {
    redirect(user.role === "admin" ? "/admin/dashboard" : "/");
  }
  return user;
}

export async function requireSuperAdminOnlyUser() {
  const user = await requireAuthenticatedUser();
  if (!hasSuperAdminOnlyAccess(user.role)) {
    throw new AuthorizationDeniedError();
  }
  return user;
}

export const requireMerchantPageUser = cache(async function requireMerchantPageUser(
  callbackUrl = "/merchant/dashboard",
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  const membership = await getMerchantStaffMembership(user.id);
  if (!membership && user.role === "seller") return user;
  if (
    !membership ||
    membership.merchant.role !== "seller" ||
    !membership.merchant.isActive ||
    membership.merchant.archivedAt ||
    membership.merchant.isSuspended ||
    membership.merchant.isAnonymized
  ) {
    redirect("/");
  }
  return {
    ...membership.merchant,
    role: "seller" as const,
  };
});

export const getMerchantWorkspacePermissions = cache(async function getMerchantWorkspacePermissions(
  userId: string,
) {
  const { prisma } = await import("@/lib/prisma");
  const [authenticatedUser, membership] = await Promise.all([
    getAuthenticatedUser(),
    getMerchantStaffMembership(userId),
  ]);
  const user = authenticatedUser?.id === userId
    ? {
        role: authenticatedUser.role,
        isSuspended: false,
        isAnonymized: false,
      }
    : await prisma.user.findUnique({
        where: { id: userId },
        select: { role: true, isSuspended: true, isAnonymized: true },
      });
  const validMembership =
    membership &&
    membership.merchant.role === "seller" &&
    membership.merchant.isActive &&
    !membership.merchant.archivedAt &&
    !membership.merchant.isSuspended &&
    !membership.merchant.isAnonymized
      ? membership
      : null;
  if (!validMembership) {
    if (user?.role === "seller" && !user.isSuspended && !user.isAnonymized) {
      const permissions = legacyMerchantPermissions(
        {
          canManageProducts: false,
          canManageOrders: false,
          canManageStaff: false,
          canManageFinancialProfile: false,
        },
        "owner",
      );
      return {
        isOwner: true,
        role: "owner" as const,
        canManageProducts: permissions.includes("products.manage"),
        canManageOrders: permissions.includes("orders.manage"),
        canManageStaff: permissions.includes("staff.manage"),
        canManageFinancialProfile: permissions.includes("finance.manage"),
        permissions,
      };
    }
    return null;
  }
  const isOwner = validMembership.role === "owner";
  const permissions = isOwner
    ? legacyMerchantPermissions(validMembership, validMembership.role)
    : validMembership.customRole
      ? expandMerchantPermissions(validMembership.customRole.permissions.filter(isMerchantPermission))
      : legacyMerchantPermissions(validMembership, validMembership.role);
  return {
    isOwner,
    role: validMembership.role,
    canManageProducts: permissions.includes("products.manage"),
    canManageOrders: permissions.includes("orders.manage"),
    canManageStaff: permissions.includes("staff.manage"),
    canManageFinancialProfile: permissions.includes("finance.manage"),
    permissions,
    ...(validMembership.customRole ? { customRoleName: validMembership.customRole.name } : {}),
  };
});

export async function requireMerchantWorkspacePermission(
  permission: LegacyMerchantPermission | MerchantPermission,
) {
  const user = await requireAuthenticatedUser();
  const permissions = await getMerchantWorkspacePermissions(user.id);
  const allowed = permissions && (
    permission === "canManageProducts" ||
    permission === "canManageOrders" ||
    permission === "canManageStaff" ||
    permission === "canManageFinancialProfile"
      ? permissions[permission]
      : permissions.permissions.includes(permission)
  );
  if (!allowed) {
    throw new AuthorizationDeniedError();
  }
  return user;
}

export async function requireMerchantWorkspaceUser(
  permission: LegacyMerchantPermission | MerchantPermission,
) {
  const user = await requireMerchantWorkspacePermission(permission);
  const { prisma } = await import("@/lib/prisma");
  const membership = await prisma.merchantStaff.findFirst({
    where: {
      userId: user.id,
      status: "active",
      merchant: {
        role: "seller",
        isActive: true,
        archivedAt: null,
        isSuspended: false,
        isAnonymized: false,
      },
    },
    select: {
      merchant: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  if (!membership && user.role === "seller") {
    const owner = await prisma.user.findFirst({
      where: {
        id: user.id,
        role: "seller",
        isActive: true,
        archivedAt: null,
        isSuspended: false,
        isAnonymized: false,
      },
      select: { id: true, name: true, email: true, role: true },
    });
    if (owner) return { ...owner, actorId: user.id };
  }
  if (!membership) {
    throw new AuthorizationDeniedError();
  }
  return {
    ...membership.merchant,
    role: "seller" as const,
    actorId: user.id,
  };
}

export async function requireCustomerPageUser(callbackUrl = "/orders") {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  if (user.role !== "customer") redirect("/");
  return user;
}

export async function requireUserRole(role: UserRole | readonly UserRole[]) {
  const user = await requireAuthenticatedUser();
  const allowedRoles = typeof role === "string" ? [role] : role;
  if (
    !allowedRoles.includes(user.role) &&
    !(allowedRoles.includes("super_admin") && hasAdminConsoleAccess(user.role))
  ) {
    throw new AuthorizationDeniedError();
  }
  return user;
}

export function authorizationErrorResponse(error: unknown) {
  if (error instanceof AuthenticationRequiredError) {
    return Response.json({ error: "Authentication required" }, { status: 401 });
  }
  if (error instanceof AuthorizationDeniedError) {
    return Response.json({ error: "You do not have permission" }, { status: 403 });
  }
  return null;
}
