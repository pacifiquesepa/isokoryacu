import "server-only";

import { prisma } from "@/lib/prisma";
import { requireSuperAdminPageUser } from "@/lib/authorization";
import type { superAdminPreferencesSchema } from "@/lib/validation/super-admin-preferences";
import type { z } from "zod";

export type SuperAdminPreferencesInput = z.infer<
  typeof superAdminPreferencesSchema
>;

export async function getSuperAdminPreferences() {
  const user = await requireSuperAdminPageUser("/super-admin/account/notifications");
  const preference = await prisma.superAdminPreference.findUnique({
    where: { superAdminId: user.id },
  });
  return (
    preference ?? {
      notificationEmail: true,
      notificationInApp: true,
      securityAlertsEmail: true,
    }
  );
}

export async function updateSuperAdminPreferences(
  superAdminId: string,
  input: SuperAdminPreferencesInput,
) {
  return prisma.superAdminPreference.upsert({
    where: { superAdminId },
    create: { superAdminId, ...input },
    update: input,
  });
}
