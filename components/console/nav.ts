import type { MessageKey } from "@/src/i18n/keys";
import { FEATURES_OFF, type Feature, type FeatureFlags } from "@/src/lib/features";

/**
 * Console navigation.
 *
 * Mirrors the NAV constant in docs/redesign/ydeck-console.html. Pages with a
 * `feature` flag are real pages wired to real routes; the flag only holds each
 * one back until the server deploy serving it is live, so none of them carries
 * a "Next" tag.
 *
 * URLs are unchanged from before the redesign: this is a navigation change,
 * not a routing change. The Desktop app, Meta OAuth and emails link to these.
 */

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  /**
   * The flag that holds this page back until the server deploy serving it is
   * live. A flagged page is a real page, so it carries no "Next" tag — it is
   * either there or it is not.
   */
  feature?: Feature;
  /**
   * False until the page exists.
   *
   * The flag governs rollout, not existence, so with the flag on in
   * development an unbuilt page still appeared in the sidebar and led to a
   * 404. A link that cannot work must not be shown; set this true in the same
   * change that adds the route.
   */
  built?: boolean;
  /**
   * A workspace permission the viewer must hold.
   *
   * Gated on the permission the server itself enforces rather than a role
   * name: roles can be renamed or re-scoped, but a page the API will refuse
   * should not appear in the navigation either way.
   */
  permission?: string;
  /** Matches child routes too. */
  match?: (pathname: string) => boolean;
  /**
   * Pages shown as tabs inside this section, the first being the section's own
   * page. Each tab keeps its own flag and permission, like any item.
   */
  tabs?: NavItem[];
};

/**
 * A group that is one agent opened as one tool.
 *
 * The sidebar shows the tool as a single entry; its items become the tool's own
 * sections, shown as tabs inside it (components/sales-operator/SalesOperatorShell.tsx).
 * The items keep their flags and permissions, so a section the person cannot
 * use is hidden in the tool exactly as it was in the sidebar.
 */
export type NavTool = { href: string; icon: string; match: (pathname: string) => boolean };

export type NavGroup = { label?: string; crumb?: string; tool?: NavTool; items: NavItem[] };

/**
 * Sales Agent's workflow and its settings, as tabs of one page, in the order
 * setup happens: where it stands, a channel, what it knows, how it behaves.
 * The addresses are the ones the Desktop app, Meta OAuth and emails link to.
 */
const WORKFLOW_TABS: NavItem[] = [
  { href: "/sales-operator", label: "Overview", icon: "i-flow", match: (p) => p === "/sales-operator" },
  {
    href: "/sales-operator/channels",
    label: "Channels",
    icon: "i-chan",
    match: (p) => p.startsWith("/sales-operator/channels"),
  },
  { href: "/sales-operator/knowledge", label: "Company knowledge", icon: "i-book", feature: "agentSetup", built: true },
  { href: "/sales-operator/agent", label: "Agent settings", icon: "i-sliders", feature: "agentSetup", built: true },
];

export const NAV: NavGroup[] = [
  {
    // The group has no sidebar heading, but Home still shows "Overview" as its
    // breadcrumb — same as the mock's route table.
    crumb: "Overview",
    items: [{ href: "/workspace", label: "Home", icon: "i-home", match: (p) => p === "/workspace" }],
  },
  {
    label: "Sales Agent",
    // Opens as one tool, with these as its sections. The sections follow the
    // ones the Sales Agent package declares for itself (its `surface`).
    tool: { href: "/sales-operator", icon: "i-agent", match: (p) => p === "/sales-operator" || p.startsWith("/sales-operator/") },
    items: [
      {
        // One workflow: where the agent stands, and its settings as tabs of it.
        href: "/sales-operator",
        label: "Workflow",
        icon: "i-flow",
        match: (p) => WORKFLOW_TABS.some((tab) => (tab.match ? tab.match(p) : p === tab.href)),
        tabs: WORKFLOW_TABS,
      },
      {
        href: "/sales-operator/conversations",
        label: "Conversations",
        icon: "i-chat",
        feature: "conversations",
        built: true,
        permission: "sales_operator.conversation.read",
        match: (p) => p.startsWith("/sales-operator/conversations"),
      },
      {
        href: "/sales-operator/leads",
        label: "Leads",
        icon: "i-lead",
        feature: "leads",
        built: true,
        // Viewers lack it, and the list route refuses them.
        permission: "sales_operator.lead.read",
      },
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
      { href: "/activity", label: "Activity log", icon: "i-activity", feature: "activity", built: true },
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

/**
 * Groups with flagged-off pages removed.
 *
 * Flags are passed in rather than imported: they are resolved on the server and
 * delivered through context, and a module-level read in client code would see
 * nothing.
 */
export function visibleNav(
  features: FeatureFlags = FEATURES_OFF,
  permissions: readonly string[] = [],
): NavGroup[] {
  // All three must hold: the page exists, its rollout flag is on, and the
  // person holds the permission the API requires for it.
  const shown = (item: NavItem) => (
    item.built !== false
    && (!item.feature || features[item.feature])
    && (!item.permission || permissions.includes(item.permission))
  );
  return NAV.map((group) => ({
    ...group,
    items: group.items.filter(shown).map((item) => (item.tabs ? { ...item, tabs: item.tabs.filter(shown) } : item)),
  })).filter((group) => group.items.length > 0);
}

/**
 * The sections of the tool whose group has this label, with the same flags and
 * permissions as the sidebar. Empty when the person can use none of them.
 */
export function toolSections(
  label: string,
  features: FeatureFlags = FEATURES_OFF,
  permissions: readonly string[] = [],
): NavItem[] {
  const group = visibleNav(features, permissions).find((candidate) => candidate.label === label && candidate.tool);
  return group?.items ?? [];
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
  "/sales-operator": ["Workflow", "Sales Agent"],
  "/sales-operator/conversations": ["Conversations", "Sales Agent"],
  "/sales-operator/leads": ["Leads", "Sales Agent"],
  "/sales-operator/channels": ["Channels", "Sales Agent"],
  "/sales-operator/knowledge": ["Company knowledge", "Sales Agent"],
  "/sales-operator/agent": ["Agent settings", "Sales Agent"],
  "/desktop-portal": ["Desktop", "Desktop"],
  "/settings/devices": ["Devices", "Desktop"],
  "/agents": ["Agents", "Workspace"],
  "/activity": ["Activity log", "Workspace"],
  "/settings/access": ["Members", "Workspace"],
  "/settings/billing": ["Billing", "Workspace"],
  "/settings/plans": ["Billing", "Workspace"],
  "/settings/invoices": ["Billing", "Workspace"],
  "/settings/profile": ["Profile", "Your account"],
  "/settings/security": ["Security", "Your account"],
  "/settings/account": ["Account & data", "Your account"],
  "/integrations": ["Integrations", "Workspace"],
  "/admin": ["Growth", "Admin"],
  "/admin/users": ["Users", "Admin"],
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

/* --- Words -------------------------------------------------------------------
   The tables above hold the English labels, which is what the mock, the visual
   gate and the tests read. These map each of them to its dictionary key, so the
   shell shows the same navigation in the person's language without the tables
   changing shape. A label with no entry here is shown as it is. */

const LABEL_KEYS: Record<string, MessageKey> = {
  "Home": "nav.home",
  "Workflow": "nav.workflow",
  "Conversations": "nav.conversations",
  "Leads": "nav.leads",
  "Channels": "nav.channels",
  "Agent settings": "nav.agentSettings",
  "Company knowledge": "nav.companyKnowledge",
  "Overview": "nav.desktopOverview",
  "Devices": "nav.devices",
  "Agents": "nav.agents",
  "Activity log": "nav.activity",
  "Members": "nav.members",
  "Billing": "nav.billing",
  "Sales Agent": "nav.group.salesAgent",
  "Desktop": "nav.group.desktop",
  "Workspace": "nav.group.workspace",
  "Your account": "nav.group.account",
  "Profile": "shell.title.profile",
  "Security": "shell.title.security",
  "Account & data": "shell.title.accountData",
  "Integrations": "shell.title.integrations",
};

/** The dictionary key for a navigation label, group heading, page title or breadcrumb. */
export function navLabelKey(label: string | null | undefined): MessageKey | null {
  return (label && LABEL_KEYS[label]) || null;
}

/** Something the tab bar's "+" can open: an agent as one tool, or a page. */
export type NewTabChoice = { href: string; label: string; icon: string; group: string | null; agent: boolean };

/**
 * What the tab bar's "+" offers, with the same flags and permissions as the
 * sidebar. Home is left out: it is the pinned first tab and always open.
 */
export function newTabChoices(
  features: FeatureFlags = FEATURES_OFF,
  permissions: readonly string[] = [],
): NewTabChoice[] {
  return visibleNav(features, permissions).flatMap((group): NewTabChoice[] => {
    if (group.tool) {
      return [{ href: group.tool.href, label: group.label ?? "", icon: group.tool.icon, group: null, agent: true }];
    }
    return group.items
      .filter((item) => item.href !== "/workspace")
      .map((item) => ({ href: item.href, label: item.label, icon: item.icon, group: group.label ?? null, agent: false }));
  });
}
