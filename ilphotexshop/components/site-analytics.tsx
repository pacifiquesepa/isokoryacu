"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isTrackableWebsitePath } from "@/lib/validation/website-analytics";

export default function SiteAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    const path = window.location.pathname;
    if (!isTrackableWebsitePath(path)) return;
    const key = `ilphotox:visit:${path}`;
    if (sessionStorage.getItem(key)) return;

    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
      cache: "no-store",
      keepalive: true,
    })
      .then((response) => {
        if (response.ok) sessionStorage.setItem(key, "1");
      })
      .catch(() => undefined);
  }, [pathname]);

  return null;
}
