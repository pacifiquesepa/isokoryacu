import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import type { UserRole } from "@prisma/client";
import { authOptions } from "@/lib/auth-options";
import { findUserForSession } from "@/lib/data-access/users";
import {
  isMerchantPermission,
  expandMerchantPermissions,
  legacyMerchantPermissions,
  type MerchantPermission,
} from "@/lib/merchant-permissions";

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

export async function getAuthenticatedUser() {
  await connection();
  const session = await getServerSession(authOptions);
  return session?.user?.id
    ? findUserForSession(session.user.id)
    : null;
}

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
  if (user.role !== "super_admin") redirect("/");
  return user;
}

export async function requireMerchantPageUser(
  callbackUrl = "/merchant/dashboard",
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  const membership = await import("@/lib/prisma").then(({ prisma }) =>
    prisma.merchantStaff.findFirst({
      where: { userId: user.id, status: "active" },
      select: {
        merchantId: true,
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
    }),
  );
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
}

export async function getMerchantWorkspacePermissions(userId: string) {
  const { prisma } = await import("@/lib/prisma");
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, isSuspended: true, isAnonymized: true },
  });
  const membership = await prisma.merchantStaff.findFirst({
    where: {
      userId,
      status: "active",
      merchant: {
        role: "seller",
        isActive: true,
        archivedAt: null,
        isSuspended: false,
        isAnonymized: false,
      },
    },
    orderBy: { createdAt: "asc" },
    select: {
      role: true,
      canManageProducts: true,
      canManageOrders: true,
      canManageStaff: true,
      canManageFinancialProfile: true,
      customRole: { select: { name: true, permissions: true } },
    },
  });
  if (!membership) {
    if (user?.role === "seller" && !user.isSuspended && !user.isAnonymized) {
      return {
        isOwner: true,
        role: "owner" as const,
        canManageProducts: true,
        canManageOrders: true,
        canManageStaff: true,
        canManageFinancialProfile: true,
        permissions: [
          "dashboard.view",
          "shop.manage",
          "products.view",
          "products.manage",
          "inventory.manage",
          "orders.view",
          "orders.manage",
          "customers.view",
          "finance.view",
          "finance.manage",
          "analytics.view",
          "marketing.manage",
          "messages.view",
          "messages.manage",
          "staff.manage",
          "audit.view",
          "profile.manage",
          "settings.manage",
          "support.manage",
        ] satisfies MerchantPermission[],
      };
    }
    return null;
  }
  const permissions = membership.customRole
    ? expandMerchantPermissions(membership.customRole.permissions.filter(isMerchantPermission))
    : legacyMerchantPermissions(membership, membership.role);
  return {
    isOwner: false,
    role: membership.role,
    canManageProducts: permissions.includes("products.manage"),
    canManageOrders: permissions.includes("orders.manage"),
    canManageStaff: permissions.includes("staff.manage"),
    canManageFinancialProfile: permissions.includes("finance.manage"),
    permissions,
    ...(membership.customRole ? { customRoleName: membership.customRole.name } : {}),
  };
}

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
  if (!allowedRoles.includes(user.role)) throw new AuthorizationDeniedError();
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
