import { z } from "zod";

export const customerSettingsSchema = z
  .object({
    language: z.enum(["en", "fr", "rw"]),
    appearance: z.enum(["light", "dark", "system"]),
    notificationEmail: z.boolean(),
    notificationInApp: z.boolean(),
    securityAlertsEmail: z.boolean(),
  })
  .strict();

export const customerDeleteAccountSchema = z
  .object({
    reason: z.string().trim().min(10).max(1000),
    password: z.string().min(1).max(72),
  })
  .strict();
