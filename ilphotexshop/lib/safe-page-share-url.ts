const shareableQueryKeys = new Set([
  "page",
  "status",
  "category",
  "sort",
  "from",
  "to",
  "segment",
  "type",
  "kind",
  "view",
  "tab",
  "limit",
]);

const safeQueryValuePattern = /^[a-zA-Z0-9._:-]{1,64}$/;

export function getSafePageSearch(search: string) {
  const safeParams = new URLSearchParams();
  const seenKeys = new Set<string>();
  for (const [key, value] of new URLSearchParams(search)) {
    const normalizedKey = key.toLowerCase();
    if (
      !shareableQueryKeys.has(normalizedKey) ||
      seenKeys.has(normalizedKey) ||
      !safeQueryValuePattern.test(value)
    ) {
      continue;
    }
    safeParams.set(normalizedKey, value);
    seenKeys.add(normalizedKey);
  }
  return safeParams.toString();
}

export function getSafePagePath(pathname: string, search: string) {
  const safeSearch = getSafePageSearch(search);
  return safeSearch ? `${pathname}?${safeSearch}` : pathname;
}

export function getSafePageShareUrl(href: string) {
  const pageUrl = new URL(href);
  return `${pageUrl.origin}${getSafePagePath(pageUrl.pathname, pageUrl.search)}`;
}
