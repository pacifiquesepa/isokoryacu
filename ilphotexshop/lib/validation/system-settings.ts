import { z } from "zod";

export const generalSystemSettingsSchema = z
  .object({
    systemName: z.string().trim().min(2).max(100),
    defaultLocale: z.enum(["en", "fr", "rw"]),
    timezone: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .regex(/^[A-Za-z_+\-/]+$/, "Timezone must use a valid IANA-style name"),
    currency: z.enum(["RWF", "USD", "EUR"]),
    dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]),
  })
  .strict();

export type GeneralSystemSettingsInput = z.infer<
  typeof generalSystemSettingsSchema
>;

const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const appearanceSystemSettingsSchema = z
  .object({
    appearanceMode: z.enum(["light", "dark"]),
    primaryColor: hexColorSchema,
    secondaryColor: hexColorSchema,
    sidebarColor: hexColorSchema,
    backgroundColor: hexColorSchema,
    textColor: hexColorSchema,
    fontFamily: z.enum(["Geist", "Arial", "Verdana", "Georgia"]),
    fontSize: z.number().int().min(12).max(18),
    buttonStyle: z.enum(["rounded", "pill", "square"]),
    borderRadius: z.number().int().min(0).max(24),
  })
  .strict();

export type AppearanceSystemSettingsInput = z.infer<
  typeof appearanceSystemSettingsSchema
>;

export const supportSystemSettingsSchema = z
  .object({
    supportPhone: z
      .string()
      .trim()
      .min(7)
      .max(32)
      .regex(/^\+?[0-9][0-9 ()-]*$/, "Enter a valid phone number"),
    supportEmail: z.string().trim().email().max(254),
    whatsappNumber: z
      .string()
      .trim()
      .min(7)
      .max(32)
      .regex(/^[0-9][0-9 ()-]*$/, "Enter a WhatsApp number without a plus sign"),
    liveChatEnabled: z.boolean(),
    supportHours: z.string().trim().min(3).max(160),
    helpCenterUrl: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine(
        (value) =>
          value.startsWith("/") ||
          /^https?:\/\//i.test(value),
        "Help center URL must be a relative path or absolute HTTP(S) URL",
      ),
  })
  .strict();

export type SupportSystemSettingsInput = z.infer<
  typeof supportSystemSettingsSchema
>;

const assetUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      value.startsWith("/") ||
      /^https?:\/\//i.test(value),
    "Asset URL must be a relative path or absolute HTTP(S) URL",
  );

export const brandingSystemSettingsSchema = z
  .object({
    mainLogoUrl: assetUrlSchema,
    darkLogoUrl: assetUrlSchema,
    faviconUrl: assetUrlSchema,
    loginLogoUrl: assetUrlSchema,
    emailLogoUrl: assetUrlSchema,
    footerText: z.string().trim().min(1).max(300),
  })
  .strict();

export type BrandingSystemSettingsInput = z.infer<
  typeof brandingSystemSettingsSchema
>;

export const typographySystemSettingsSchema = z
  .object({
    fontFamily: z.enum(["Geist", "Arial", "Verdana", "Georgia"]),
    headingFontFamily: z.enum(["Geist", "Arial", "Verdana", "Georgia"]),
    fontSize: z.number().int().min(12).max(18),
    lineHeight: z.enum(["compact", "normal", "relaxed"]),
    headingScale: z.enum(["compact", "balanced", "large"]),
  })
  .strict();

export type TypographySystemSettingsInput = z.infer<
  typeof typographySystemSettingsSchema
>;

export const localizationSystemSettingsSchema = z
  .object({
    defaultLocale: z.enum(["en", "fr", "rw"]),
    supportedLocales: z
      .array(z.enum(["en", "fr", "rw"]))
      .min(1)
      .max(3)
      .refine(
        (locales) => new Set(locales).size === locales.length,
        "Supported locales must be unique",
      ),
    localeSelectorEnabled: z.boolean(),
    numberLocale: z.enum(["en-RW", "fr-RW", "rw-RW"]),
  })
  .strict()
  .refine(
    (values) => values.supportedLocales.includes(values.defaultLocale),
    {
      message: "Default language must be included in supported languages",
      path: ["defaultLocale"],
    },
  );

export type LocalizationSystemSettingsInput = z.infer<
  typeof localizationSystemSettingsSchema
>;

export const marketplaceSystemSettingsSchema = z
  .object({
    merchantRegistrationEnabled: z.boolean(),
    customerRegistrationEnabled: z.boolean(),
    productApprovalRequired: z.boolean(),
    defaultProductVisibility: z.enum(["pending", "published", "draft"]),
    productSchedulingEnabled: z.boolean(),
    reviewsEnabled: z.boolean(),
    cartEnabled: z.boolean(),
  })
  .strict();

export type MarketplaceSystemSettingsInput = z.infer<
  typeof marketplaceSystemSettingsSchema
>;

export const paymentSystemSettingsSchema = z
  .object({
    taxEnabled: z.boolean(),
    taxRateBasisPoints: z.number().int().min(0).max(5000),
    platformCommissionBasisPoints: z.number().int().min(0).max(10000),
    settlementSchedule: z.enum(["daily", "weekly", "monthly"]),
    refundsEnabled: z.boolean(),
    refundDeadlineDays: z.number().int().min(0).max(365),
  })
  .strict();

export type PaymentSystemSettingsInput = z.infer<
  typeof paymentSystemSettingsSchema
>;

export const securitySystemSettingsSchema = z
  .object({
    maintenanceMode: z.boolean(),
    maintenanceMessage: z.string().trim().min(3).max(500),
    passwordMinLength: z.number().int().min(8).max(32),
    sessionLifetimeHours: z.number().int().min(1).max(168),
    loginMaxAttempts: z.number().int().min(3).max(20),
  })
  .strict();

export type SecuritySystemSettingsInput = z.infer<
  typeof securitySystemSettingsSchema
>;

export const currencySystemSettingsSchema = z
  .object({
    currency: z.enum(["RWF", "USD", "EUR"]),
    supportedCurrencies: z
      .array(z.enum(["RWF", "USD", "EUR"]))
      .min(1)
      .max(3)
      .refine(
        (currencies) => new Set(currencies).size === currencies.length,
        "Supported currencies must be unique",
      ),
    decimalPlaces: z.number().int().min(0).max(2),
    thousandsSeparator: z.enum([",", ".", " "]),
    currencyPosition: z.enum(["prefix", "suffix"]),
  })
  .strict()
  .refine(
    (values) => values.supportedCurrencies.includes(values.currency),
    {
      message: "Default currency must be included in supported currencies",
      path: ["currency"],
    },
  );

export type CurrencySystemSettingsInput = z.infer<
  typeof currencySystemSettingsSchema
>;

export const taxSystemSettingsSchema = z
  .object({
    taxEnabled: z.boolean(),
    taxName: z.string().trim().min(2).max(40),
    taxRegistrationNumber: z.string().trim().max(64),
    taxRateBasisPoints: z.number().int().min(0).max(5000),
    taxInclusivePricing: z.boolean(),
  })
  .strict();

export type TaxSystemSettingsInput = z.infer<
  typeof taxSystemSettingsSchema
>;

export const emailSystemSettingsSchema = z
  .object({
    emailEnabled: z.boolean(),
    smtpHost: z.string().trim().min(3).max(255),
    smtpPort: z.number().int().min(1).max(65535),
    smtpSecure: z.boolean(),
    smtpUser: z.string().trim().email().max(254).or(z.literal("")),
    smtpFromName: z.string().trim().min(1).max(100),
    smtpFromEmail: z.string().trim().email().max(254).or(z.literal("")),
  })
  .strict();

export type EmailSystemSettingsInput = z.infer<
  typeof emailSystemSettingsSchema
>;

export const smsSystemSettingsSchema = z
  .object({
    smsEnabled: z.boolean(),
    smsProvider: z.enum(["generic", "twilio", "africastalking"]),
    smsApiBaseUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (value) =>
          value === "" ||
          /^https?:\/\//i.test(value),
        "SMS API base URL must be an absolute HTTP(S) URL",
      ),
    smsSenderName: z.string().trim().min(2).max(40),
  })
  .strict();

export type SmsSystemSettingsInput = z.infer<
  typeof smsSystemSettingsSchema
>;

export const storageSystemSettingsSchema = z
  .object({
    storageProvider: z.enum(["database", "local"]),
    maxProductImageMb: z.number().int().min(1).max(20),
    maxKycDocumentMb: z.number().int().min(1).max(20),
    maxPaymentProofMb: z.number().int().min(1).max(20),
    cacheEnabled: z.boolean(),
    cacheDefaultTtlSeconds: z.number().int().min(30).max(86400),
  })
  .strict();

export type StorageSystemSettingsInput = z.infer<
  typeof storageSystemSettingsSchema
>;
