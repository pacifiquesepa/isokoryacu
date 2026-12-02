import type { UserRole } from "@prisma/client";

const roleLandingPaths = {
  customer: "/",
  seller: "/merchant/dashboard",
  admin: "/admin/dashboard",
  super_admin: "/super-admin/dashboard",
} satisfies Record<UserRole, string>;

function isCustomerOnlyPath(path: string) {
  const pathname = path.split(/[?#]/, 1)[0];
  return (
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/orders" ||
    pathname.startsWith("/orders/")
  );
}

export function getPostLoginDestination(
  role: UserRole | undefined,
  callbackUrl: string,
) {
  if (!role) return callbackUrl;

  const landingPath = roleLandingPaths[role];
  if (callbackUrl === "/") {
    return role === "customer" ? callbackUrl : landingPath;
  }
  if (role !== "customer" && isCustomerOnlyPath(callbackUrl)) {
    return landingPath;
  }
  return callbackUrl;
}
