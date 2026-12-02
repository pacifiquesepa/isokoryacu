import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "My Settings | Merchant portal" };

const settingsSections = [
  {
    title: "Notification Settings",
    description: "Choose whether order alerts appear in the merchant workspace.",
    href: "/merchant/settings/notifications",
  },
  {
    title: "Personal Appearance",
    description: "Set a light, dark, or system-matched dashboard appearance.",
    href: "/merchant/settings/appearance",
  },
  {
    title: "Language Preferences",
    description: "Set the language used for merchant order notifications.",
    href: "/merchant/settings/language",
  },
  {
    title: "Change Password",
    description: "Update the password for your signed-in account.",
    href: "/merchant/settings/password",
  },
  {
    title: "Two-Factor Authentication",
    description: "Add another verification step when signing in.",
    href: "/merchant/settings/security",
  },
  {
    title: "Device & Session Management",
    description: "Review known devices and revoke active sign-in sessions.",
    href: "/merchant/settings/devices",
  },
  {
    title: "Email Preferences",
    description: "Choose whether order updates are sent to the merchant email.",
    href: "/merchant/settings/email",
  },
];

export default function MerchantSettingsPage() {
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">Workspace / My Settings</div>
          <h1>My Settings</h1>
          <p>Manage your merchant workspace preferences and account security.</p>
        </div>
      </div>
      <div className="merchant-settings-grid">
        {settingsSections.map((section) => (
          <Link className="merchant-settings-card" href={section.href} key={section.href}>
            <strong>{section.title}</strong>
            <span>{section.description}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
