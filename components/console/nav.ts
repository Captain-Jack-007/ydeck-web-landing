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
    items: [{ href: "/workspace", label: "Home", icon: "home", match: (p) => p === "/workspace" }],
  },
  {
    label: "Sales Agent",
    items: [
      { href: "/sales-operator/conversations", label: "Conversations", icon: "chat", planned: true },
      { href: "/sales-operator/leads", label: "Leads", icon: "lead", planned: true },
      {
        href: "/sales-operator/channels",
        label: "Channels",
        icon: "radio",
        match: (p) => p.startsWith("/sales-operator/channels"),
      },
      { href: "/sales-operator/setup", label: "Agent setup", icon: "sliders", planned: true },
    ],
  },
  {
    label: "Desktop",
    items: [
      { href: "/desktop-portal", label: "Overview", icon: "desktop" },
      { href: "/settings/devices", label: "Devices", icon: "laptop" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { href: "/agents", label: "Agents", icon: "agent" },
      { href: "/workspace/activity", label: "Activity log", icon: "activity", planned: true },
      { href: "/settings/access", label: "Members", icon: "members" },
      {
        href: "/settings/billing",
        label: "Billing",
        icon: "billing",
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

/** The group a route belongs to, used as the top-bar breadcrumb. */
export function groupFor(pathname: string): string | null {
  for (const group of NAV) {
    if (group.items.some((item) => (item.match ? item.match(pathname) : pathname === item.href))) {
      return group.label ?? group.crumb ?? null;
    }
  }
  if (pathname.startsWith("/settings")) return "Your account";
  return null;
}

export function titleFor(pathname: string): string {
  for (const group of NAV) {
    for (const item of group.items) {
      if (item.match ? item.match(pathname) : pathname === item.href) return item.label;
    }
  }
  const settings: Record<string, string> = {
    "/settings/profile": "Profile",
    "/settings/security": "Security",
    "/settings/account": "Account & data",
    "/settings/plans": "Billing",
    "/settings/invoices": "Billing",
  };
  return settings[pathname] ?? "YDeck";
}
