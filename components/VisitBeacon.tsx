"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { shouldCountVisit } from "@/src/lib/visit-beacon";

let firstView = true;

/**
 * Counts a page view on YDeck's own server: the page's path and the site the
 * visitor came from, nothing else. No cookie, no ID, no outside service, and
 * nothing is sent when the browser asks not to be tracked.
 */
export function VisitBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || typeof window === "undefined") return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (!shouldCountVisit(pathname, { doNotTrack: nav.doNotTrack, globalPrivacyControl: nav.globalPrivacyControl })) return;
    // Only the first view of a page load came from somewhere else; later views
    // are moves inside the site.
    const referrer = firstView ? document.referrer : window.location.origin;
    firstView = false;
    try {
      void fetch("/api/v1/site/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname, referrer }),
        credentials: "omit",
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Counting must never break the page.
    }
  }, [pathname]);

  return null;
}
