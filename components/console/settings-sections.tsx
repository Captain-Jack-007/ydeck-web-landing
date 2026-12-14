"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/**
 * What each Settings section shows when Settings opens as a window over the
 * page you are on, without leaving it. The same pages also have addresses of
 * their own (a link to /settings/billing opens the window over Home), so each
 * section is loaded from its page only when it is first opened.
 */
const loading = () => <div className="setw-loading" aria-hidden />;

const SECTIONS: Record<string, ComponentType> = {
  "/settings/general": dynamic(() => import("@/app/settings/general/page"), { loading }),
  "/settings/profile": dynamic(() => import("@/app/settings/profile/page"), { loading }),
  "/settings/security": dynamic(() => import("@/app/settings/security/page"), { loading }),
  "/settings/access": dynamic(() => import("@/app/settings/access/page"), { loading }),
  "/settings/billing": dynamic(() => import("@/app/settings/billing/page"), { loading }),
  "/settings/plans": dynamic(() => import("@/app/settings/plans/page"), { loading }),
  "/settings/invoices": dynamic(() => import("@/app/settings/invoices/page"), { loading }),
  "/activity": dynamic(() => import("@/components/console/ActivityView").then((m) => m.ActivityView), { loading }),
  "/desktop-portal": dynamic(() => import("@/components/workspace/DesktopView").then((m) => m.DesktopView), { loading }),
  "/settings/devices": dynamic(() => import("@/app/settings/devices/page"), { loading }),
  "/settings/account": dynamic(() => import("@/app/settings/account/page"), { loading }),
};

/** The section shown for a Settings address, or null for one that has none. */
export function settingsSectionFor(path: string): ComponentType | null {
  return SECTIONS[path.split(/[?#]/)[0]] ?? null;
}

/** Every address that opens in the window, for tests. */
export const SETTINGS_SECTION_PATHS = Object.keys(SECTIONS);
