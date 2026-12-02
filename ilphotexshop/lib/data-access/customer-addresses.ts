import "server-only";

import { UserRole } from "@prisma/client";
import type { User } from "@prisma/client";
import { AuthorizationDeniedError } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import type { CustomerAddressInput } from "@/lib/validation/customer-address";

type CustomerActor = Pick<User, "id" | "role">;

export type CustomerAddressRecord = {
  id: string;
  customerId: string;
  label: "home" | "work" | "other";
  fullName: string;
  phone: string;
  country: string;
  province: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  streetAddress: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function assertCustomer(actor: CustomerActor) {
  if (actor.role !== UserRole.customer) throw new AuthorizationDeniedError();
}

export async function getCustomerAddresses(actor: CustomerActor) {
  assertCustomer(actor);
  const rows = await prisma.customerAddress.findMany({
    where: { customerId: actor.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });
  return rows.map((row): CustomerAddressRecord => ({
    ...row,
    label: row.label === "work" || row.label === "other" ? row.label : "home",
  }));
}

export async function getCustomerAddress(actor: CustomerActor, addressId: string) {
  assertCustomer(actor);
  const row = await prisma.customerAddress.findFirst({
    where: { id: addressId, customerId: actor.id },
  });
  if (!row) return null;
  return {
    ...row,
    label: row.label === "work" || row.label === "other" ? row.label : "home",
  } satisfies CustomerAddressRecord;
}

export async function saveCustomerAddress(
  actor: CustomerActor,
  input: CustomerAddressInput,
  addressId?: string,
) {
  assertCustomer(actor);
  return prisma.$transaction(async (transaction) => {
    if (input.isDefault) {
      await transaction.customerAddress.updateMany({
        where: { customerId: actor.id, isDefault: true },
        data: { isDefault: false },
      });
    }
    if (addressId) {
      const updated = await transaction.customerAddress.updateMany({
        where: { id: addressId, customerId: actor.id },
        data: {
          ...input,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
        },
      });
      if (updated.count !== 1) throw new AuthorizationDeniedError();
      return transaction.customerAddress.findFirst({
        where: { id: addressId, customerId: actor.id },
      });
    }
    const count = await transaction.customerAddress.count({
      where: { customerId: actor.id },
    });
    return transaction.customerAddress.create({
      data: {
        customerId: actor.id,
        ...input,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        isDefault: input.isDefault || count === 0,
      },
    });
  });
}

export async function setCustomerDefaultAddress(
  actor: CustomerActor,
  addressId: string,
) {
  assertCustomer(actor);
  return prisma.$transaction(async (transaction) => {
    const address = await transaction.customerAddress.findFirst({
      where: { id: addressId, customerId: actor.id },
      select: { id: true },
    });
    if (!address) throw new AuthorizationDeniedError();
    await transaction.customerAddress.updateMany({
      where: { customerId: actor.id, isDefault: true },
      data: { isDefault: false },
    });
    await transaction.customerAddress.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  });
}

export async function deleteCustomerAddress(
  actor: CustomerActor,
  addressId: string,
) {
  assertCustomer(actor);
  return prisma.$transaction(async (transaction) => {
    const address = await transaction.customerAddress.findFirst({
      where: { id: addressId, customerId: actor.id },
      select: { id: true, isDefault: true },
    });
    if (!address) throw new AuthorizationDeniedError();
    await transaction.customerAddress.delete({ where: { id: addressId } });
    if (address.isDefault) {
      const replacement = await transaction.customerAddress.findFirst({
        where: { customerId: actor.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true },
      });
      if (replacement) {
        await transaction.customerAddress.update({
          where: { id: replacement.id },
          data: { isDefault: true },
        });
      }
    }
  });
}
