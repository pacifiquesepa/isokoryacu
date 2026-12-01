export function isTrackableWebsitePath(value: string) {
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("?") ||
    value.includes("#") ||
    value.includes("\\") ||
    /%(?:2f|5c)/i.test(value) ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return false;
  }

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(value);
  } catch {
    return false;
  }

  if (decodedPath.includes("?") || decodedPath.includes("#") || decodedPath.includes("\\")) {
    return false;
  }

  const firstSegment = decodedPath.split("/")[1]?.toLowerCase();
  const excludedSegments = new Set([
    "account",
    "admin",
    "api",
    "checkout",
    "forgot-password",
    "login",
    "maintenance",
    "merchant",
    "orders",
    "register",
    "staff-invite",
    "super-admin",
    "support",
  ]);
  return !excludedSegments.has(firstSegment ?? "");
}
