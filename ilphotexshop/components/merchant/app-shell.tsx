"use client";

import Image from "next/image";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  MessageCircle,
  PackagePlus,
  Search,
  Store,
  X,
} from "lucide-react";
import type { MerchantStaffRole } from "@prisma/client";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { merchantNavSections } from "@/components/merchant/navigation";
import type { MerchantPermission } from "@/lib/merchant-permissions";

function subscribeToHashChange(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getHashSnapshot() {
  return window.location.hash;
}

function getServerHashSnapshot() {
  return "";
}

type MerchantAppShellProps = {
  children: ReactNode;
  userName: string;
  userEmail: string;
  permissions?: {
    isOwner: boolean;
    role: MerchantStaffRole;
    canManageProducts: boolean;
    canManageOrders: boolean;
    canManageStaff: boolean;
    canManageFinancialProfile: boolean;
    permissions: MerchantPermission[];
  } | null;
};

function isActiveHref(pathname: string, href: string, query: string, hash: string) {
  const [pathAndQuery, targetHash] = href.split("#");
  const [targetPath, targetQuery] = pathAndQuery.split("?");
  if (targetPath !== pathname) return false;
  if (targetHash) return `#${targetHash}` === hash;
  const currentParams = new URLSearchParams(query);
  if (targetQuery) {
    const targetParams = new URLSearchParams(targetQuery);
    return [...targetParams].every(
      ([key, value]) => currentParams.get(key) === value,
    );
  }
  return (
    !currentParams.has("status") &&
    !currentParams.has("segment") &&
    !currentParams.has("type") &&
    !currentParams.has("recipient") &&
    !hash
  );
}

export default function MerchantAppShell({
  children,
  userName,
  userEmail,
  permissions,
}: MerchantAppShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<{
    pathname: string;
    sectionId: string;
  } | null>(null);
  const [productSearch, setProductSearch] = useState(searchParams.get("q") ?? "");
  const canManageSettings =
    permissions?.permissions.includes("settings.manage") ?? false;
  const hash = useSyncExternalStore(
    subscribeToHashChange,
    getHashSnapshot,
    getServerHashSnapshot,
  );
  const query = searchParams.toString();
  useEffect(() => {
    if (!canManageSettings) return;
    let active = true;
    let updatedLocally = false;
    const handlePreferenceUpdate = () => {
      updatedLocally = true;
    };
    window.addEventListener("merchant-preferences-updated", handlePreferenceUpdate);
    fetch("/api/seller/preferences", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Merchant preferences could not be loaded.");
        const data: unknown = await response.json();
        if (
          !data ||
          typeof data !== "object" ||
          !("appearance" in data) ||
          !("language" in data) ||
          !["light", "dark", "system"].includes(String(data.appearance)) ||
          !["en", "fr", "rw"].includes(String(data.language))
        ) {
          throw new Error("Merchant preferences have an invalid format.");
        }
        if (!active || updatedLocally) return;
        document
          .querySelector<HTMLElement>(".merchant-app")
          ?.setAttribute("data-appearance", String(data.appearance));
        document.documentElement.dataset.merchantLanguage = String(data.language);
        document.documentElement.lang = String(data.language);
      })
      .catch((error: unknown) => {
        console.error("Could not apply merchant preferences", error);
      });
    return () => {
      active = false;
      window.removeEventListener("merchant-preferences-updated", handlePreferenceUpdate);
    };
  }, [canManageSettings]);
  const currentSection =
    pathname.startsWith("/merchant/finance")
      ? "finance"
      : pathname.startsWith("/merchant/inventory")
      ? "inventory"
      : pathname.startsWith("/merchant/products")
      ? "products"
      : pathname.startsWith("/merchant/orders")
        ? "orders"
        : pathname.startsWith("/merchant/customers")
          ? "customers"
        : pathname.startsWith("/merchant/shop")
          ? "shop"
        : pathname.startsWith("/merchant/profile")
          ? "account"
            : pathname.startsWith("/merchant/staff")
              ? "staff"
                : pathname.startsWith("/merchant/analytics")
              ? "analytics"
                : pathname.startsWith("/merchant/promotions")
              ? "marketing"
                : pathname.startsWith("/merchant/messages")
              ? "messages"
                : pathname.startsWith("/merchant/support")
              ? "messages"
                : pathname.startsWith("/merchant/notifications")
              ? "messages"
                : pathname.startsWith("/merchant/audit")
              ? "audit"
                : pathname.startsWith("/merchant/settings")
              ? "settings"
                : pathname.startsWith("/merchant/help")
              ? "help"
              : "overview";
  const openSection =
    expandedSection?.pathname === pathname
      ? expandedSection.sectionId
      : null;
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);

  const initials =
    userName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "M";

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (productSearch.trim()) params.set("q", productSearch.trim());
    if (query) params.set("status", query);
    router.push(`/merchant/products${params.size ? `?${params}` : ""}`);
    setMobileOpen(false);
  }

  return (
    <div
      className={`merchant-app${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}
    >
      <header className="merchant-topbar">
        <button
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-controls="merchant-sidebar"
          aria-expanded={mobileOpen}
          className="merchant-mobile-toggle"
          onClick={() => setMobileOpen((open) => !open)}
          type="button"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        {(!permissions || permissions.isOwner || permissions.permissions.includes("products.view") || permissions.permissions.includes("products.manage")) && <form className="merchant-search" onSubmit={handleSearch} role="search">
          <Search aria-hidden="true" size={18} />
          <input
            aria-label="Search my products"
            autoComplete="off"
            onChange={(event) => setProductSearch(event.target.value)}
            placeholder="Search my products"
            value={productSearch}
          />
          {productSearch && (
            <button
              aria-label="Clear product search"
              onClick={() => setProductSearch("")}
              type="button"
            >
              <X size={15} />
            </button>
          )}
        </form>}
        <div className="merchant-topbar-actions">
          {(!permissions || permissions.isOwner || permissions.permissions.includes("messages.view") || permissions.permissions.includes("support.manage")) && (
            <Link
              aria-label="Messages"
              className="merchant-topbar-shortcut"
              href="/merchant/messages"
            >
              <MessageCircle aria-hidden="true" size={18} />
              <span>Messages</span>
            </Link>
          )}
          {(!permissions || permissions.isOwner || permissions.permissions.includes("messages.view")) && (
            <Link
              aria-label="Notifications"
              className="merchant-topbar-shortcut"
              href="/merchant/notifications"
            >
              <Bell aria-hidden="true" size={18} />
              <span>Notifications</span>
            </Link>
          )}
          <Link className="merchant-store-link" href="/">
            <Store size={16} />
            Storefront
            <ArrowUpRight size={14} />
          </Link>
          {(!permissions || permissions.isOwner || permissions.permissions.includes("products.manage")) && <Link
            aria-label="Add product"
            className="merchant-new-product"
            href="/merchant/products/new"
          >
            <PackagePlus size={16} />
            <span>Add product</span>
          </Link>}
        </div>
      </header>

      <button
        aria-label="Close navigation"
        className="merchant-nav-backdrop"
        onClick={() => setMobileOpen(false)}
        type="button"
      />

      <div className="merchant-workspace">
        <aside
          aria-label="Merchant navigation"
          className="merchant-sidebar"
          id="merchant-sidebar"
        >
          <div className="merchant-brand">
            <Link aria-label="ILPhotoX Shop merchant dashboard" href="/merchant/dashboard">
              <Image
                alt=""
                height={38}
                src="/ilphotox-shop-logo.png"
                width={38}
              />
              <span>
                <strong>ILPhotoX Shop</strong>
                <small>MERCHANT PORTAL</small>
              </span>
            </Link>
            <button
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="merchant-collapse-button"
              onClick={() => setCollapsed((value) => !value)}
              type="button"
            >
              {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
          </div>

          <nav aria-label="Merchant sections" className="merchant-nav">
            <p className="merchant-nav-caption">WORKSPACE</p>
            {merchantNavSections
              .map((section) => ({
                ...section,
                visibleItems: section.items.filter((item) =>
                  !permissions ||
                  permissions.isOwner ||
                  (item.permission ?? section.permission).some((permission) =>
                    permissions.permissions.includes(permission),
                  ),
                ),
              }))
              .filter((section) =>
                !permissions ||
                permissions.isOwner ||
                (section.permission.some((permission) =>
                  permissions.permissions.includes(permission),
                ) && section.visibleItems.length > 0),
              )
              .map((section) => {
              const Icon = section.icon;
              const active = currentSection === section.id;
              const expanded = openSection === null
                ? active
                : openSection === section.id;
              return (
                <div className="merchant-nav-group" key={section.id}>
                  <button
                    aria-controls={`merchant-subnav-${section.id}`}
                    aria-expanded={!collapsed && expanded}
                    aria-label={collapsed ? section.label : undefined}
                    className={`merchant-nav-item${active ? " is-active" : ""}`}
                    onClick={() => {
                      if (collapsed) {
                        setCollapsed(false);
                        setExpandedSection({ pathname, sectionId: section.id });
                      } else {
                        const isExpanded = openSection === null
                            ? active
                            : openSection === section.id;
                        setExpandedSection({
                          pathname,
                          sectionId: isExpanded ? "" : section.id,
                        });
                      }
                    }}
                    title={collapsed ? section.label : undefined}
                    type="button"
                  >
                    <Icon aria-hidden="true" size={19} />
                    <span>{section.label}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="merchant-nav-chevron"
                      size={15}
                    />
                  </button>
                  {expanded && !collapsed && (
                    <div className="merchant-subnav" id={`merchant-subnav-${section.id}`}>
                      {section.visibleItems.map((item) => {
                        const selected = isActiveHref(
                          pathname,
                          item.href,
                          query,
                          hash,
                        );
                        return (
                          <Link
                            aria-current={selected ? "page" : undefined}
                            className={`merchant-subnav-link${selected ? " is-active" : ""}`}
                            href={item.href}
                            key={`${section.id}:${item.href}:${item.label}`}
                            onClick={() => setMobileOpen(false)}
                          >
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="merchant-account">
            <span aria-hidden="true" className="merchant-avatar">
              {initials}
            </span>
            <span className="merchant-account-copy">
              <strong>{userName}</strong>
              <small>{userEmail}</small>
              <small>Seller account</small>
            </span>
            <button
              aria-label="Sign out"
              className="merchant-signout"
              onClick={() => signOut({ callbackUrl: "/login" })}
              title="Sign out"
              type="button"
            >
              <LogOut size={17} />
            </button>
          </div>
        </aside>

        <main className="merchant-content">{children}</main>
      </div>
      <footer className="merchant-global-footer">
        ILPhotoX Shop · Merchant workspace
      </footer>
    </div>
  );
}
