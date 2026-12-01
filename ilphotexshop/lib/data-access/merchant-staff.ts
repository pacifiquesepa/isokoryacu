import "server-only";

import {
  Prisma,
  MerchantStaffRole,
  MerchantStaffStatus,
  MerchantStaffAuditAction,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  assertGrantableMerchantPermissions,
  AuthorizationDeniedError,
  getAuthenticatedUser,
  getMerchantWorkspacePermissions,
  requireMerchantPageUser,
} from "@/lib/authorization";
import {
  expandMerchantPermissions,
  isMerchantPermission,
  legacyMerchantPermissions,
  legacyPermissionFlags,
  type MerchantPermission,
} from "@/lib/merchant-permissions";

export class MerchantCustomRoleInUseError extends Error {
  constructor() {
    super("Reassign staff and cancel pending invitations before deleting this role.");
    this.name = "MerchantCustomRoleInUseError";
  }
}

export function isMerchantCustomRoleNameConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function getMerchantStaffData(status?: "active" | "inactive") {
  const merchant = await requireMerchantPageUser("/merchant/staff");
  const actor = await getAuthenticatedUser();
  const actorPermissions = actor
    ? await getMerchantWorkspacePermissions(actor.id)
    : null;
  const where: Prisma.MerchantStaffWhereInput = {
    merchantId: merchant.id,
    ...(status ? { status: status === "active" ? MerchantStaffStatus.active : MerchantStaffStatus.inactive } : {}),
  };
  const [rows, total, active, inactive, availableUsers, customRoles] = await prisma.$transaction([
    prisma.merchantStaff.findMany({
      where,
      select: {
        id: true,
        role: true,
        status: true,
        canManageProducts: true,
        canManageOrders: true,
        canManageStaff: true,
        canManageFinancialProfile: true,
        customRoleId: true,
        customRole: { select: { id: true, name: true, permissions: true } },
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, name: true, email: true, isActive: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    }),
    prisma.merchantStaff.count({ where: { merchantId: merchant.id } }),
    prisma.merchantStaff.count({
      where: { merchantId: merchant.id, status: MerchantStaffStatus.active },
    }),
    prisma.merchantStaff.count({
      where: { merchantId: merchant.id, status: MerchantStaffStatus.inactive },
    }),
    prisma.user.findMany({
      where: {
        isActive: true,
        archivedAt: null,
        isAnonymized: false,
        role: { not: "super_admin" },
        merchantStaffMemberships: {
          none: { merchantId: merchant.id },
        },
      },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.merchantCustomRole.findMany({
      where: { merchantId: merchant.id },
      select: {
        id: true,
        name: true,
        permissions: true,
        _count: { select: { assignments: true, invitations: { where: { status: "pending" } } } },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
  ]);
  return {
    merchant,
    rows,
    total,
    active,
    inactive,
    availableUsers,
    customRoles,
    grantablePermissions: actorPermissions?.permissions ?? [],
    isWorkspaceOwner: actorPermissions?.isOwner ?? false,
  };
}

export async function upsertMerchantStaffAssignment(
  actorId: string,
  input: {
  userId: string;
  role: MerchantStaffRole;
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageStaff: boolean;
  canManageFinancialProfile: boolean;
  customRoleId?: string | null;
  grantablePermissions: MerchantPermission[];
  isOwner: boolean;
  },
) {
  const merchant = await requireMerchantPageUser("/merchant/staff");
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { isActive: true, archivedAt: true, isAnonymized: true, role: true },
  });
  if (
    !user ||
    user.role === "super_admin" ||
    !user.isActive ||
    user.archivedAt ||
    user.isAnonymized
  ) {
    throw new Error("Choose an active, identifiable account.");
  }
  if (input.userId === merchant.id) {
    throw new Error("The merchant owner does not need a staff assignment.");
  }
  let customRole: { id: string; permissions: string[] } | null = null;
  if (input.customRoleId) {
    customRole = await prisma.merchantCustomRole.findFirst({
      where: { id: input.customRoleId, merchantId: merchant.id },
      select: { id: true, permissions: true },
    });
    if (!customRole) throw new AuthorizationDeniedError();
  }
  const rolePermissions = customRole
    ? expandMerchantPermissions(customRole.permissions.filter(isMerchantPermission))
    : null;
  const flags = rolePermissions
    ? legacyPermissionFlags(rolePermissions)
    : {
        canManageProducts: input.canManageProducts,
        canManageOrders: input.canManageOrders,
        canManageStaff: input.canManageStaff,
        canManageFinancialProfile: input.canManageFinancialProfile,
      };
  const role = customRole ? MerchantStaffRole.support : input.role;
  if (!input.isOwner && role === "owner") {
    throw new AuthorizationDeniedError();
  }
  const grantedPermissions = rolePermissions ?? legacyMerchantPermissions(flags, role);
  if (!input.isOwner) {
    assertGrantableMerchantPermissions(grantedPermissions, input.grantablePermissions);
  }
  if (role === "owner" && !flags.canManageStaff) {
    throw new AuthorizationDeniedError();
  }
  const existing = await prisma.merchantStaff.findUnique({
    where: {
      merchantId_userId: { merchantId: merchant.id, userId: input.userId },
    },
    select: {
      id: true,
      role: true,
      canManageProducts: true,
      canManageOrders: true,
      canManageStaff: true,
      canManageFinancialProfile: true,
      customRoleId: true,
    },
  });
  return prisma.$transaction(async (transaction) => {
    const staff = await transaction.merchantStaff.upsert({
      where: {
        merchantId_userId: { merchantId: merchant.id, userId: input.userId },
      },
      create: {
        merchantId: merchant.id,
        userId: input.userId,
        role,
        status: MerchantStaffStatus.active,
        ...flags,
        customRoleId: customRole?.id ?? null,
      },
      update: {
        role,
        status: MerchantStaffStatus.active,
        ...flags,
        customRoleId: customRole?.id ?? null,
      },
    });
    await transaction.merchantStaffAudit.create({
      data: {
        merchantId: merchant.id,
        actorId,
        targetId: input.userId,
        action: existing
          ? MerchantStaffAuditAction.permissions_updated
          : MerchantStaffAuditAction.assigned,
        detail: existing
          ? `oldRole=${existing.role}; newRole=${role}; oldCustomRole=${existing.customRoleId ?? "none"}; newCustomRole=${customRole?.id ?? "none"}; oldPermissions=[products=${existing.canManageProducts},orders=${existing.canManageOrders},staff=${existing.canManageStaff},finance=${existing.canManageFinancialProfile}]; newPermissions=[products=${flags.canManageProducts},orders=${flags.canManageOrders},staff=${flags.canManageStaff},finance=${flags.canManageFinancialProfile}]`
          : `oldRole=none; newRole=${role}; newCustomRole=${customRole?.id ?? "none"}; newPermissions=[products=${flags.canManageProducts},orders=${flags.canManageOrders},staff=${flags.canManageStaff},finance=${flags.canManageFinancialProfile}]`,
        success: true,
      },
    });
    return staff;
  });
}

export async function createMerchantCustomRole(
  actorId: string,
  input: {
    name: string;
    permissions: MerchantPermission[];
    grantablePermissions: MerchantPermission[];
    isOwner: boolean;
  },
) {
  const merchant = await requireMerchantPageUser("/merchant/staff");
  if (!input.isOwner) {
    assertGrantableMerchantPermissions(input.permissions, input.grantablePermissions);
  }
  return prisma.$transaction(async (transaction) => {
    const role = await transaction.merchantCustomRole.create({
      data: { merchantId: merchant.id, name: input.name, permissions: input.permissions },
      select: { id: true, name: true, permissions: true },
    });
    await transaction.merchantStaffAudit.create({
      data: {
        merchantId: merchant.id,
        actorId,
        targetId: merchant.id,
        action: MerchantStaffAuditAction.custom_role_created,
        detail: `roleId=${role.id}; name=${role.name}; permissions=[${role.permissions.join(",")}]`,
      },
    });
    return role;
  });
}

export async function updateMerchantCustomRole(
  actorId: string,
  roleId: string,
  input: {
    name: string;
    permissions: MerchantPermission[];
    grantablePermissions: MerchantPermission[];
    isOwner: boolean;
  },
) {
  const merchant = await requireMerchantPageUser("/merchant/staff");
  if (!input.isOwner) {
    assertGrantableMerchantPermissions(input.permissions, input.grantablePermissions);
  }
  return prisma.$transaction(async (transaction) => {
    const previous = await transaction.merchantCustomRole.findFirst({
      where: { id: roleId, merchantId: merchant.id },
      select: { id: true, name: true, permissions: true },
    });
    if (!previous) throw new AuthorizationDeniedError();
    const role = await transaction.merchantCustomRole.update({
      where: { id: previous.id },
      data: { name: input.name, permissions: input.permissions },
      select: { id: true, name: true, permissions: true },
    });
    await transaction.merchantStaffAudit.create({
      data: {
        merchantId: merchant.id,
        actorId,
        targetId: merchant.id,
        action: MerchantStaffAuditAction.custom_role_updated,
        detail: `roleId=${role.id}; oldName=${previous.name}; newName=${role.name}; oldPermissions=[${previous.permissions.join(",")}]; newPermissions=[${role.permissions.join(",")}]`,
      },
    });
    return role;
  });
}

export async function deleteMerchantCustomRole(actorId: string, roleId: string) {
  const merchant = await requireMerchantPageUser("/merchant/staff");
  return prisma.$transaction(async (transaction) => {
    const role = await transaction.merchantCustomRole.findFirst({
      where: { id: roleId, merchantId: merchant.id },
      select: {
        id: true,
        name: true,
        _count: { select: { assignments: true, invitations: { where: { status: "pending" } } } },
      },
    });
    if (!role) throw new AuthorizationDeniedError();
    if (role._count.assignments || role._count.invitations) {
      throw new MerchantCustomRoleInUseError();
    }
    await transaction.merchantCustomRole.delete({ where: { id: role.id } });
    await transaction.merchantStaffAudit.create({
      data: {
        merchantId: merchant.id,
        actorId,
        targetId: merchant.id,
        action: MerchantStaffAuditAction.custom_role_deleted,
        detail: `roleId=${role.id}; name=${role.name}`,
      },
    });
  });
}

export async function setMerchantStaffAssignmentStatus(
  actorId: string,
  staffId: string,
  status: "active" | "inactive",
  isOwner: boolean,
) {
  const merchant = await requireMerchantPageUser("/merchant/staff");
  return prisma.$transaction(async (transaction) => {
    const staff = await transaction.merchantStaff.findFirst({
      where: { id: staffId, merchantId: merchant.id },
      select: { id: true, userId: true, role: true, status: true },
    });
    if (!staff) throw new AuthorizationDeniedError();
    if (staff.role === "owner" && !isOwner) throw new AuthorizationDeniedError();
    const result = await transaction.merchantStaff.updateMany({
      where: { id: staffId, merchantId: merchant.id },
      data: {
        status:
          status === "active"
            ? MerchantStaffStatus.active
            : MerchantStaffStatus.inactive,
      },
    });
    if (result.count !== 1) throw new AuthorizationDeniedError();
    await transaction.merchantStaffAudit.create({
      data: {
        merchantId: merchant.id,
        actorId,
        targetId: staff.userId,
        action:
          status === "active"
            ? MerchantStaffAuditAction.activated
            : MerchantStaffAuditAction.suspended,
        detail: `oldStatus=${staff.status}; newStatus=${status}`,
        success: true,
      },
    });
    return true;
  });
}
