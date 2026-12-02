import type { ReactNode } from "react";
import Link from "next/link";

export default function MerchantSettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="merchant-page">
      <div className="merchant-page-heading">
        <div>
          <div className="merchant-breadcrumb">
            <Link href="/merchant/settings">My Settings</Link> / {title}
          </div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      <section className="merchant-panel merchant-form-panel">{children}</section>
    </div>
  );
}
