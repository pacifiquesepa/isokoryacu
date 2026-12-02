const actionMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function shouldReportApiActionStatus(
  method: string,
  requestUrl: string,
  origin: string,
) {
  if (!actionMethods.has(method.toUpperCase())) return false;

  let url: URL;
  let baseOrigin: URL;
  try {
    baseOrigin = new URL(origin);
    url = new URL(requestUrl, baseOrigin);
  } catch {
    return false;
  }

  if (url.origin !== baseOrigin.origin || !url.pathname.startsWith("/api/")) {
    return false;
  }

  return !(
    url.pathname === "/api/analytics/visit" ||
    /^\/api\/products\/[^/]+\/(?:view|engagement)$/.test(url.pathname) ||
    /^\/api\/marketing\/campaigns\/[^/]+\/event$/.test(url.pathname) ||
    url.pathname.endsWith("/typing")
  );
}
