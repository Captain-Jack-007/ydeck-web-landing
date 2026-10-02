/**
 * Console navigation.
 *
 * Mirrors the NAV constant in docs/redesign/ydeck-console.html. `planned: true`
 * items only appear when NEXT_PUBLIC_CONSOLE_PREVIEW is on, and even then they
 * carry a "Next" tag and lead to a layout shell with an empty state — never
 * fabricated data.
 *
 * URLs are unchanged from before the redesign: this is a navigation change,
 * not a routing change. The Desktop app, Meta OAuth and emails link to these.
 */

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  /** Not built yet — hidden unless the preview flag is on. */
  planned?: boolean;
  /** Matches child routes too. */
  match?: (pathname: string) => boolean;
};

export type NavGroup = { label?: string; crumb?: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    // The group has no sidebar heading, but Home still shows "Overview" as its
    // breadcrumb — same as the mock's route table.
    crumb: "Overview",
    items: [{ href: "/workspace", label: "Home", icon: "i-home", match: (p) => p === "/workspace" }],
  },
  {
    label: "Sales Agent",
    items: [
      { href: "/sales-operator/conversations", label: "Conversations", icon: "i-chat", planned: true },
      { href: "/sales-operator/leads", label: "Leads", icon: "i-lead", planned: true },
      {
        href: "/sales-operator/channels",
        label: "Channels",
        icon: "i-chan",
        match: (p) => p.startsWith("/sales-operator/channels"),
      },
      { href: "/sales-operator/setup", label: "Agent setup", icon: "i-sliders", planned: true },
    ],
  },
  {
    label: "Desktop",
    items: [
      { href: "/desktop-portal", label: "Overview", icon: "i-desktop" },
      { href: "/settings/devices", label: "Devices", icon: "i-laptop" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/agents", label: "Agents", icon: "i-agent" },
      { href: "/workspace/activity", label: "Activity log", icon: "i-activity", planned: true },
      { href: "/settings/access", label: "Members", icon: "i-members" },
      {
        href: "/settings/billing",
        label: "Billing",
        icon: "i-billing",
        match: (p) => ["/settings/billing", "/settings/plans", "/settings/invoices"].includes(p),
      },
    ],
  },
];

export const PREVIEW = process.env.NEXT_PUBLIC_CONSOLE_PREVIEW === "1";

/** Groups with planned items filtered out unless the preview flag is on. */
export function visibleNav(): NavGroup[] {
  return NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => PREVIEW || !item.planned),
  })).filter((group) => group.items.length > 0);
}

/**
 * Top-bar title and breadcrumb per route, copied from the mock's ROUTES table.
 *
 * Kept separate from the sidebar labels because the mock uses different words
 * in the two places: Desktop's sidebar entry reads "Overview" (it sits under a
 * "Desktop" heading) while the top bar reads "Desktop / Desktop".
 */
const ROUTES: Record<string, [title: string, crumb: string]> = {
  "/workspace": ["Home", "Overview"],
  "/sales-operator/conversations": ["Conversations", "Sales Agent"],
  "/sales-operator/leads": ["Leads", "Sales Agent"],
  "/sales-operator/channels": ["Channels", "Sales Agent"],
  "/sales-operator/setup": ["Agent setup", "Sales Agent"],
  "/desktop-portal": ["Desktop", "Desktop"],
  "/settings/devices": ["Devices", "Desktop"],
  "/agents": ["Agents", "Workspace"],
  "/workspace/activity": ["Activity log", "Workspace"],
  "/settings/access": ["Members", "Workspace"],
  "/settings/billing": ["Billing", "Workspace"],
  "/settings/plans": ["Billing", "Workspace"],
  "/settings/invoices": ["Billing", "Workspace"],
  "/settings/profile": ["Profile", "Your account"],
  "/settings/security": ["Security", "Your account"],
  "/settings/account": ["Account & data", "Your account"],
  "/integrations": ["Integrations", "Workspace"],
};

/** The breadcrumb above the page title. */
export function groupFor(pathname: string): string | null {
  const route = ROUTES[pathname];
  if (route) return route[1];
  for (const group of NAV) {
    if (group.items.some((item) => (item.match ? item.match(pathname) : pathname === item.href))) {
      return group.label ?? group.crumb ?? null;
    }
  }
  if (pathname.startsWith("/settings")) return "Your account";
  return null;
}

export function titleFor(pathname: string): string {
  const route = ROUTES[pathname];
  if (route) return route[0];
  for (const group of NAV) {
    for (const item of group.items) {
      if (item.match ? item.match(pathname) : pathname === item.href) return item.label;
    }
  }
  return "YDeck";
}
