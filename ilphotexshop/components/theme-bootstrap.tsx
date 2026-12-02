"use client";

import { useEffect } from "react";

type AppearanceTheme = {
  appearanceMode: "light" | "dark";
  primaryColor: string;
  secondaryColor: string;
  sidebarColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: "Geist" | "Arial" | "Verdana" | "Georgia";
  fontSize: number;
  buttonStyle: "rounded" | "pill" | "square";
  borderRadius: number;
};

export default function ThemeBootstrap() {
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/system/theme", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch("/api/system/branding", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch("/api/system/typography", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch("/api/system/localization", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch("/api/system/security", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch("/api/system/currency", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : null,
      ),
    ])
      .then((responses) => {
        if (!active) return;
        const themePayload = responses[0] as { theme?: AppearanceTheme } | null;
        const brandingPayload = responses[1] as
          | {
              branding?: {
                faviconUrl: string;
                footerText: string;
              };
            }
          | null;
        const typographyPayload = responses[2] as
          | {
              typography?: {
                fontFamily: "Geist" | "Arial" | "Verdana" | "Georgia";
                headingFontFamily: "Geist" | "Arial" | "Verdana" | "Georgia";
                fontSize: number;
                lineHeight: "compact" | "normal" | "relaxed";
                headingScale: "compact" | "balanced" | "large";
              };
            }
          | null;
        const localizationPayload = responses[3] as
          | {
              localization?: {
                defaultLocale: "en" | "fr" | "rw";
                supportedLocales: ("en" | "fr" | "rw")[];
                localeSelectorEnabled: boolean;
                numberLocale: "en-RW" | "fr-RW" | "rw-RW";
              };
            }
          | null;
        const securityPayload = responses[4] as
          | {
              security?: {
                maintenanceMode: boolean;
                maintenanceMessage: string;
              };
            }
          | null;
        const currencyPayload = responses[5] as
          | {
              currency?: {
                currency: "RWF" | "USD" | "EUR";
                supportedCurrencies: ("RWF" | "USD" | "EUR")[];
                decimalPlaces: number;
                thousandsSeparator: "," | "." | " ";
                currencyPosition: "prefix" | "suffix";
              };
            }
          | null;
        const theme = themePayload?.theme;
        if (theme) {
        const root = document.documentElement;
        root.dataset.theme = theme.appearanceMode;
        root.dataset.buttonStyle = theme.buttonStyle;
        root.style.setProperty("--primary", theme.primaryColor);
        root.style.setProperty("--accent", theme.secondaryColor);
        root.style.setProperty("--sidebar-bg", theme.sidebarColor);
        root.style.setProperty("--background", theme.backgroundColor);
        root.style.setProperty("--text-primary", theme.textColor);
        root.style.setProperty("--radius-md", `${theme.borderRadius}px`);
        root.style.setProperty("--radius-lg", `${theme.borderRadius + 4}px`);
        root.style.setProperty("--font-sans", `${theme.fontFamily}, Arial, Helvetica, sans-serif`);
        root.style.fontSize = `${theme.fontSize}px`;
        }
        const branding = brandingPayload?.branding;
        if (branding) {
          let favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
          if (!favicon) {
            favicon = document.createElement("link");
            favicon.rel = "icon";
            document.head.appendChild(favicon);
          }
          favicon.href = branding.faviconUrl;
          document.documentElement.dataset.footerText = branding.footerText;
        }
        const typography = typographyPayload?.typography;
        if (typography) {
          const root = document.documentElement;
          const lineHeight = {
            compact: "1.35",
            normal: "1.5",
            relaxed: "1.75",
          }[typography.lineHeight];
          const headingScale = {
            compact: "1.12",
            balanced: "1.25",
            large: "1.4",
          }[typography.headingScale];
          root.style.setProperty("--font-sans", `${typography.fontFamily}, Arial, Helvetica, sans-serif`);
          root.style.setProperty("--font-heading", `${typography.headingFontFamily}, serif`);
          root.style.setProperty("--line-height-platform", lineHeight);
          root.style.setProperty("--heading-scale-platform", headingScale);
          root.style.fontSize = `${typography.fontSize}px`;
        }
        const localization = localizationPayload?.localization;
        if (localization) {
          if (!document.documentElement.dataset.merchantLanguage) {
            document.documentElement.lang = localization.defaultLocale;
          }
          document.documentElement.dataset.supportedLocales =
            localization.supportedLocales.join(",");
          document.documentElement.dataset.localeSelector =
            localization.localeSelectorEnabled ? "enabled" : "disabled";
        }
        const currency = currencyPayload?.currency;
        if (currency) {
          document.documentElement.dataset.currency = currency.currency;
          document.documentElement.dataset.supportedCurrencies =
            currency.supportedCurrencies.join(",");
          document.documentElement.dataset.decimalPlaces =
            String(currency.decimalPlaces);
          document.documentElement.dataset.thousandsSeparator =
            currency.thousandsSeparator;
          document.documentElement.dataset.currencyPosition =
            currency.currencyPosition;
        }
        const security = securityPayload?.security;
        if (
          security?.maintenanceMode &&
          !window.location.pathname.startsWith("/super-admin") &&
          window.location.pathname !== "/maintenance"
        ) {
          window.location.replace("/maintenance");
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return null;
}
