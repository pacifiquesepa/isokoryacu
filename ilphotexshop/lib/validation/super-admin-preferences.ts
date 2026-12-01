import { z } from "zod";

export const superAdminPreferencesSchema = z
  .object({
    notificationEmail: z.boolean(),
    notificationInApp: z.boolean(),
    securityAlertsEmail: z.boolean(),
  })
  .strict();
