import "server-only";

import { prisma } from "@/lib/prisma";
import type {
  AppearanceSystemSettingsInput,
  GeneralSystemSettingsInput,
  SupportSystemSettingsInput,
  BrandingSystemSettingsInput,
  TypographySystemSettingsInput,
  LocalizationSystemSettingsInput,
  MarketplaceSystemSettingsInput,
  PaymentSystemSettingsInput,
  SecuritySystemSettingsInput,
  CurrencySystemSettingsInput,
  TaxSystemSettingsInput,
  EmailSystemSettingsInput,
  SmsSystemSettingsInput,
  StorageSystemSettingsInput,
} from "@/lib/validation/system-settings";

export const defaultGeneralSystemSettings = {
  id: "default",
  systemName: "ILPhotoX Shop",
  defaultLocale: "en",
  timezone: "Africa/Kigali",
  currency: "RWF",
  dateFormat: "DD/MM/YYYY",
};

export const defaultAppearanceSystemSettings = {
  appearanceMode: "light",
  primaryColor: "#1465b8",
  secondaryColor: "#f5a623",
  sidebarColor: "#0b3b70",
  backgroundColor: "#f5f7fa",
  textColor: "#252f3f",
  fontFamily: "Geist",
  fontSize: 14,
  buttonStyle: "rounded",
  borderRadius: 10,
};

export const defaultSupportSystemSettings = {
  supportPhone: "+250788390989",
  supportEmail: "support@ilphotoxshop.com",
  whatsappNumber: "250736494012",
  liveChatEnabled: true,
  supportHours: "Monday-Friday, 8:00-18:00",
  helpCenterUrl: "/support/all-in-one",
};

export const defaultBrandingSystemSettings = {
  mainLogoUrl: "/ilphotox-shop-logo.png",
  darkLogoUrl: "/ilphotox-shop-logo.png",
  faviconUrl: "/favicon.ico",
  loginLogoUrl: "/ilphotox-shop-logo.png",
  emailLogoUrl: "/ilphotox-shop-logo.png",
  footerText: "ILPhotoX Shop — Rwanda's trusted marketplace.",
};

export const defaultTypographySystemSettings = {
  fontFamily: "Geist",
  headingFontFamily: "Geist",
  fontSize: 14,
  lineHeight: "normal",
  headingScale: "balanced",
};

export const defaultLocalizationSystemSettings = {
  defaultLocale: "en",
  supportedLocales: ["en", "fr", "rw"],
  localeSelectorEnabled: true,
  numberLocale: "en-RW",
};

export const defaultMarketplaceSystemSettings = {
  merchantRegistrationEnabled: true,
  customerRegistrationEnabled: true,
  productApprovalRequired: true,
  defaultProductVisibility: "pending" as "pending" | "published" | "draft",
  productSchedulingEnabled: true,
  reviewsEnabled: true,
  cartEnabled: true,
};

export const defaultPaymentSystemSettings = {
  taxEnabled: false,
  taxRateBasisPoints: 0,
  platformCommissionBasisPoints: 200,
  settlementSchedule: "weekly" as "daily" | "weekly" | "monthly",
  refundsEnabled: true,
  refundDeadlineDays: 7,
};

export const defaultSecuritySystemSettings = {
  maintenanceMode: false,
  maintenanceMessage: "The marketplace is temporarily unavailable.",
  passwordMinLength: 12,
  sessionLifetimeHours: 8,
  loginMaxAttempts: 5,
};

export const defaultCurrencySystemSettings = {
  currency: "RWF" as "RWF" | "USD" | "EUR",
  supportedCurrencies: ["RWF" as "RWF" | "USD" | "EUR"],
  decimalPlaces: 0,
  thousandsSeparator: "," as "," | "." | " ",
  currencyPosition: "suffix" as "prefix" | "suffix",
};

export const defaultTaxSystemSettings = {
  taxEnabled: false,
  taxName: "Tax",
  taxRegistrationNumber: "",
  taxRateBasisPoints: 0,
  taxInclusivePricing: false,
};

export const defaultEmailSystemSettings = {
  emailEnabled: true,
  smtpHost: "smtp.gmail.com",
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: "",
  smtpFromName: "ILPhotoX Shop",
  smtpFromEmail: "",
};

export const defaultSmsSystemSettings = {
  smsEnabled: false,
  smsProvider: "generic" as "generic" | "twilio" | "africastalking",
  smsApiBaseUrl: "",
  smsSenderName: "ILPhotoX",
};

export const defaultStorageSystemSettings = {
  storageProvider: "database" as "database" | "local",
  maxProductImageMb: 5,
  maxKycDocumentMb: 2,
  maxPaymentProofMb: 2,
  cacheEnabled: true,
  cacheDefaultTtlSeconds: 300,
};

export async function getGeneralSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  return settings ?? defaultGeneralSystemSettings;
}

export async function getAppearanceSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultAppearanceSystemSettings;
  return {
    appearanceMode: settings.appearanceMode,
    primaryColor: settings.primaryColor,
    secondaryColor: settings.secondaryColor,
    sidebarColor: settings.sidebarColor,
    backgroundColor: settings.backgroundColor,
    textColor: settings.textColor,
    fontFamily: settings.fontFamily,
    fontSize: settings.fontSize,
    buttonStyle: settings.buttonStyle,
    borderRadius: settings.borderRadius,
  };
}

export async function updateAppearanceSystemSettings(
  actorId: string,
  input: AppearanceSystemSettingsInput,
) {
  const previous = await getAppearanceSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof AppearanceSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        appearanceMode: true,
        primaryColor: true,
        secondaryColor: true,
        sidebarColor: true,
        backgroundColor: true,
        textColor: true,
        fontFamily: true,
        fontSize: true,
        buttonStyle: true,
        borderRadius: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "appearance", changes },
    });
    return settings;
  });
}

export async function getSupportSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultSupportSystemSettings;
  return {
    supportPhone: settings.supportPhone,
    supportEmail: settings.supportEmail,
    whatsappNumber: settings.whatsappNumber,
    liveChatEnabled: settings.liveChatEnabled,
    supportHours: settings.supportHours,
    helpCenterUrl: settings.helpCenterUrl,
  };
}

export async function updateSupportSystemSettings(
  actorId: string,
  input: SupportSystemSettingsInput,
) {
  const previous = await getSupportSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof SupportSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        supportPhone: true,
        supportEmail: true,
        whatsappNumber: true,
        liveChatEnabled: true,
        supportHours: true,
        helpCenterUrl: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "support", changes },
    });
    return settings;
  });
}

export async function getBrandingSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultBrandingSystemSettings;
  return {
    mainLogoUrl: settings.mainLogoUrl,
    darkLogoUrl: settings.darkLogoUrl,
    faviconUrl: settings.faviconUrl,
    loginLogoUrl: settings.loginLogoUrl,
    emailLogoUrl: settings.emailLogoUrl,
    footerText: settings.footerText,
  };
}

export async function updateBrandingSystemSettings(
  actorId: string,
  input: BrandingSystemSettingsInput,
) {
  const previous = await getBrandingSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof BrandingSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        mainLogoUrl: true,
        darkLogoUrl: true,
        faviconUrl: true,
        loginLogoUrl: true,
        emailLogoUrl: true,
        footerText: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "branding", changes },
    });
    return settings;
  });
}

export async function getTypographySystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultTypographySystemSettings;
  return {
    fontFamily: settings.fontFamily,
    headingFontFamily: settings.headingFontFamily,
    fontSize: settings.fontSize,
    lineHeight: settings.lineHeight,
    headingScale: settings.headingScale,
  };
}

export async function updateTypographySystemSettings(
  actorId: string,
  input: TypographySystemSettingsInput,
) {
  const previous = await getTypographySystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof TypographySystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        fontFamily: true,
        headingFontFamily: true,
        fontSize: true,
        lineHeight: true,
        headingScale: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "typography", changes },
    });
    return settings;
  });
}

export async function getLocalizationSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultLocalizationSystemSettings;
  const locales = Array.isArray(settings.supportedLocales)
    ? settings.supportedLocales.filter(
        (locale): locale is "en" | "fr" | "rw" =>
          locale === "en" || locale === "fr" || locale === "rw",
      )
    : [];
  return {
    defaultLocale: settings.defaultLocale as "en" | "fr" | "rw",
    supportedLocales: locales.length ? locales : ["en", "fr", "rw"],
    localeSelectorEnabled: settings.localeSelectorEnabled,
    numberLocale: settings.numberLocale as "en-RW" | "fr-RW" | "rw-RW",
  };
}

export async function updateLocalizationSystemSettings(
  actorId: string,
  input: LocalizationSystemSettingsInput,
) {
  const previous = await getLocalizationSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof LocalizationSystemSettingsInput)[])
      .filter((key) => {
        const oldValue = previous[key];
        const newValue = input[key];
        return Array.isArray(oldValue) && Array.isArray(newValue)
          ? JSON.stringify(oldValue) !== JSON.stringify(newValue)
          : oldValue !== newValue;
      })
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        defaultLocale: input.defaultLocale,
        supportedLocales: input.supportedLocales,
        localeSelectorEnabled: input.localeSelectorEnabled,
        numberLocale: input.numberLocale,
      },
      update: {
        defaultLocale: input.defaultLocale,
        supportedLocales: input.supportedLocales,
        localeSelectorEnabled: input.localeSelectorEnabled,
        numberLocale: input.numberLocale,
      },
      select: {
        defaultLocale: true,
        supportedLocales: true,
        localeSelectorEnabled: true,
        numberLocale: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "localization", changes },
    });
    return settings;
  });
}

export async function getMarketplaceSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultMarketplaceSystemSettings;
  return {
    merchantRegistrationEnabled: settings.merchantRegistrationEnabled,
    customerRegistrationEnabled: settings.customerRegistrationEnabled,
    productApprovalRequired: settings.productApprovalRequired,
    defaultProductVisibility: settings.defaultProductVisibility as
      | "pending"
      | "published"
      | "draft",
    productSchedulingEnabled: settings.productSchedulingEnabled,
    reviewsEnabled: settings.reviewsEnabled,
    cartEnabled: settings.cartEnabled,
  };
}

export async function updateMarketplaceSystemSettings(
  actorId: string,
  input: MarketplaceSystemSettingsInput,
) {
  const previous = await getMarketplaceSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof MarketplaceSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        merchantRegistrationEnabled: true,
        customerRegistrationEnabled: true,
        productApprovalRequired: true,
        defaultProductVisibility: true,
        productSchedulingEnabled: true,
        reviewsEnabled: true,
        cartEnabled: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "marketplace", changes },
    });
    return settings;
  });
}

export async function getPaymentSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultPaymentSystemSettings;
  return {
    taxEnabled: settings.taxEnabled,
    taxRateBasisPoints: settings.taxRateBasisPoints,
    platformCommissionBasisPoints: settings.platformCommissionBasisPoints,
    settlementSchedule: settings.settlementSchedule as "daily" | "weekly" | "monthly",
    refundsEnabled: settings.refundsEnabled,
    refundDeadlineDays: settings.refundDeadlineDays,
  };
}

export async function updatePaymentSystemSettings(
  actorId: string,
  input: PaymentSystemSettingsInput,
) {
  const previous = await getPaymentSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof PaymentSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        taxEnabled: true,
        taxRateBasisPoints: true,
        platformCommissionBasisPoints: true,
        settlementSchedule: true,
        refundsEnabled: true,
        refundDeadlineDays: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "payment", changes },
    });
    return settings;
  });
}

export async function getSecuritySystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultSecuritySystemSettings;
  return {
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
    passwordMinLength: settings.passwordMinLength,
    sessionLifetimeHours: settings.sessionLifetimeHours,
    loginMaxAttempts: settings.loginMaxAttempts,
  };
}

export async function updateSecuritySystemSettings(
  actorId: string,
  input: SecuritySystemSettingsInput,
) {
  const previous = await getSecuritySystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof SecuritySystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        maintenanceMode: true,
        maintenanceMessage: true,
        passwordMinLength: true,
        sessionLifetimeHours: true,
        loginMaxAttempts: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "security", changes },
    });
    return settings;
  });
}

export async function getCurrencySystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultCurrencySystemSettings;
  const currencies = Array.isArray(settings.supportedCurrencies)
    ? settings.supportedCurrencies.filter(
        (currency): currency is "RWF" | "USD" | "EUR" =>
          currency === "RWF" || currency === "USD" || currency === "EUR",
      )
    : [];
  return {
    currency: settings.currency as "RWF" | "USD" | "EUR",
    supportedCurrencies: currencies.length
      ? currencies
      : ["RWF" as "RWF" | "USD" | "EUR"],
    decimalPlaces: settings.decimalPlaces,
    thousandsSeparator: settings.thousandsSeparator as "," | "." | " ",
    currencyPosition: settings.currencyPosition as "prefix" | "suffix",
  };
}

export async function updateCurrencySystemSettings(
  actorId: string,
  input: CurrencySystemSettingsInput,
) {
  const previous = await getCurrencySystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof CurrencySystemSettingsInput)[])
      .filter((key) => {
        const oldValue = previous[key];
        const newValue = input[key];
        return Array.isArray(oldValue) && Array.isArray(newValue)
          ? JSON.stringify(oldValue) !== JSON.stringify(newValue)
          : oldValue !== newValue;
      })
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        currency: input.currency,
        supportedCurrencies: input.supportedCurrencies,
        decimalPlaces: input.decimalPlaces,
        thousandsSeparator: input.thousandsSeparator,
        currencyPosition: input.currencyPosition,
      },
      update: {
        currency: input.currency,
        supportedCurrencies: input.supportedCurrencies,
        decimalPlaces: input.decimalPlaces,
        thousandsSeparator: input.thousandsSeparator,
        currencyPosition: input.currencyPosition,
      },
      select: {
        currency: true,
        supportedCurrencies: true,
        decimalPlaces: true,
        thousandsSeparator: true,
        currencyPosition: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "currency", changes },
    });
    return settings;
  });
}

export async function getTaxSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultTaxSystemSettings;
  return {
    taxEnabled: settings.taxEnabled,
    taxName: settings.taxName,
    taxRegistrationNumber: settings.taxRegistrationNumber,
    taxRateBasisPoints: settings.taxRateBasisPoints,
    taxInclusivePricing: settings.taxInclusivePricing,
  };
}

export async function updateTaxSystemSettings(
  actorId: string,
  input: TaxSystemSettingsInput,
) {
  const previous = await getTaxSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof TaxSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        taxEnabled: true,
        taxName: true,
        taxRegistrationNumber: true,
        taxRateBasisPoints: true,
        taxInclusivePricing: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "tax", changes },
    });
    return settings;
  });
}

export async function getEmailSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultEmailSystemSettings;
  return {
    emailEnabled: settings.emailEnabled,
    smtpHost: settings.smtpHost,
    smtpPort: settings.smtpPort,
    smtpSecure: settings.smtpSecure,
    smtpUser: settings.smtpUser,
    smtpFromName: settings.smtpFromName,
    smtpFromEmail: settings.smtpFromEmail,
  };
}

export async function updateEmailSystemSettings(
  actorId: string,
  input: EmailSystemSettingsInput,
) {
  const previous = await getEmailSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof EmailSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        emailEnabled: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUser: true,
        smtpFromName: true,
        smtpFromEmail: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "email", changes },
    });
    return settings;
  });
}

export async function getSmsSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultSmsSystemSettings;
  return {
    smsEnabled: settings.smsEnabled,
    smsProvider: settings.smsProvider as "generic" | "twilio" | "africastalking",
    smsApiBaseUrl: settings.smsApiBaseUrl,
    smsSenderName: settings.smsSenderName,
  };
}

export async function updateSmsSystemSettings(
  actorId: string,
  input: SmsSystemSettingsInput,
) {
  const previous = await getSmsSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof SmsSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        smsEnabled: true,
        smsProvider: true,
        smsApiBaseUrl: true,
        smsSenderName: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "sms", changes },
    });
    return settings;
  });
}

export async function getStorageSystemSettings() {
  const settings = await prisma.systemSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) return defaultStorageSystemSettings;
  return {
    storageProvider: settings.storageProvider as "database" | "local",
    maxProductImageMb: settings.maxProductImageMb,
    maxKycDocumentMb: settings.maxKycDocumentMb,
    maxPaymentProofMb: settings.maxPaymentProofMb,
    cacheEnabled: settings.cacheEnabled,
    cacheDefaultTtlSeconds: settings.cacheDefaultTtlSeconds,
  };
}

export async function updateStorageSystemSettings(
  actorId: string,
  input: StorageSystemSettingsInput,
) {
  const previous = await getStorageSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof StorageSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );
  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
      select: {
        storageProvider: true,
        maxProductImageMb: true,
        maxKycDocumentMb: true,
        maxPaymentProofMb: true,
        cacheEnabled: true,
        cacheDefaultTtlSeconds: true,
      },
    });
    await transaction.systemSettingAudit.create({
      data: { actorId, section: "storage", changes },
    });
    return settings;
  });
}

export async function updateGeneralSystemSettings(
  actorId: string,
  input: GeneralSystemSettingsInput,
) {
  const previous = await getGeneralSystemSettings();
  const changes = Object.fromEntries(
    (Object.keys(input) as (keyof GeneralSystemSettingsInput)[])
      .filter((key) => previous[key] !== input[key])
      .map((key) => [key, { from: previous[key], to: input[key] }]),
  );

  if (Object.keys(changes).length === 0) return previous;

  return prisma.$transaction(async (transaction) => {
    const settings = await transaction.systemSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...input },
      update: input,
    });
    await transaction.systemSettingAudit.create({
      data: {
        actorId,
        section: "general",
        changes,
      },
    });
    return settings;
  });
}
