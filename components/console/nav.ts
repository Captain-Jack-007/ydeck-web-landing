import type { MessageKey } from "@/src/i18n/keys";

/**
 * Console navigation.
 *
 * Mirrors the NAV constant in docs/redesign/ydeck-console.html. Every page
 * listed here is a real page wired to a live server route.
 *
 * URLs are unchanged from before the redesign: this is a navigation change,
 * not a routing change. The Desktop app, Meta OAuth and emails link to these.
 */

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  /**
   * False until the page exists. A link that cannot work must not be shown;
   * set this true in the same change that adds the route.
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
   * A heading shown above this item in an agent's sidebar, starting a group
   * (such as "Setup"). Items after it belong to that group until the next heading.
   */
  heading?: string;
};

/**
 * A group that is one agent opened as one tool.
 *
 * Home's sidebar lists the agent as one entry. Opening it gives the agent its
 * own tab and its own sidebar, with its items as that sidebar's sections
 * (components/console/AgentWorkspace.tsx). The items keep their permissions, so
 * a section the person cannot use is hidden there too.
 */
export type NavTool = { href: string; icon: string; match: (pathname: string) => boolean };

/**
 * Where a group shows. "side" groups are Home's sidebar. "settings" groups are
 * the section list of the Settings window (account, workspace and Desktop
 * pages), which the profile menu opens over the page you are on, as Claude's
 * desktop app does. "catalogue" is the agents catalogue, reached from "Add an agent".
 */
export type NavPlace = "side" | "settings" | "catalogue";

export type NavGroup = {
  label?: string;
  crumb?: string;
  tool?: NavTool;
  place?: NavPlace;
  /** An agent the workspace adds first: its catalogue id. The sidebar lists it only once it is added. */
  addedAgent?: string;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    // The group has no sidebar heading, but Home still shows "Overview" as its
    // breadcrumb — same as the mock's route table.
    crumb: "Overview",
    items: [{ href: "/workspace", label: "Home", icon: "i-home", match: (p) => p === "/workspace" }],
  },
  {
    label: "Sales Agent",
    // Opens as one tool with its own sidebar. Daily work first, then what is
    // set up once. The addresses are the ones the Desktop app, Meta OAuth and
    // emails link to.
    tool: { href: "/sales-operator", icon: "i-agent", match: (p) => p === "/sales-operator" || p.startsWith("/sales-operator/") },
    items: [
      { href: "/sales-operator", label: "Overview", icon: "i-flow", match: (p) => p === "/sales-operator" },
      {
        href: "/sales-operator/conversations",
        label: "Conversations",
        icon: "i-chat",
        built: true,
        permission: "sales_operator.conversation.read",
        match: (p) => p.startsWith("/sales-operator/conversations"),
      },
      {
        href: "/sales-operator/leads",
        label: "Leads",
        icon: "i-lead",
        built: true,
        // Viewers lack it, and the list route refuses them.
        permission: "sales_operator.lead.read",
      },
      {
        href: "/sales-operator/channels",
        label: "Channels",
        icon: "i-chan",
        heading: "Setup",
        match: (p) => p.startsWith("/sales-operator/channels"),
      },
      { href: "/sales-operator/knowledge", label: "Company knowledge", icon: "i-book", built: true },
      { href: "/sales-operator/agent", label: "Agent settings", icon: "i-sliders", built: true },
    ],
  },
  {
    label: "Voice Agent",
    addedAgent: "voice-agent",
    // Its own agent, in customer service or sales, taking calls. Shown to people whose workspace role can read
    // calls, which the server grants once it has Voice Agent; until then the tab stays hidden.
    tool: { href: "/voice-agent", icon: "i-wave", match: (p) => p === "/voice-agent" || p.startsWith("/voice-agent/") },
    items: [
      { href: "/voice-agent", label: "Overview", icon: "i-flow", permission: "voice.call.read", match: (p) => p === "/voice-agent" },
      { href: "/voice-agent/test", label: "Test call", icon: "i-mic", permission: "voice.settings.manage" },
      {
        href: "/voice-agent/calls",
        label: "Calls",
        icon: "i-phone",
        permission: "voice.call.read",
        match: (p) => p.startsWith("/voice-agent/calls"),
      },
      { href: "/voice-agent/roles", label: "Roles", icon: "i-person", heading: "Setup", permission: "voice.call.read" },
      { href: "/voice-agent/channels", label: "Channels", icon: "i-chan", permission: "voice.call.read" },
      { href: "/voice-agent/knowledge", label: "Company knowledge", icon: "i-book", permission: "voice.call.read" },
      { href: "/voice-agent/settings", label: "Agent settings", icon: "i-sliders", permission: "voice.settings.manage" },
    ],
  },
  {
    // Settings opens here. Like the first rows of a settings window, it has
    // no heading of its own.
    place: "settings",
    items: [{ href: "/settings/general", label: "General", icon: "i-sliders" }],
  },
  {
    label: "Your account",
    place: "settings",
    items: [
      { href: "/settings/profile", label: "Profile", icon: "i-user" },
      { href: "/settings/security", label: "Security", icon: "i-shield" },
    ],
  },
  {
    label: "Workspace",
    place: "settings",
    items: [
      { href: "/settings/access", label: "Members", icon: "i-members" },
      {
        href: "/settings/billing",
        label: "Billing",
        icon: "i-billing",
        match: (p) => ["/settings/billing", "/settings/plans", "/settings/invoices"].includes(p),
      },
      { href: "/activity", label: "Activity log", icon: "i-activity", built: true },
    ],
  },
  {
    label: "Desktop",
    place: "settings",
    items: [
      { href: "/desktop-portal", label: "Desktop app", icon: "i-desktop" },
      { href: "/settings/devices", label: "Devices", icon: "i-laptop" },
    ],
  },
  {
    label: "Privacy and data",
    place: "settings",
    items: [{ href: "/settings/account", label: "Account & data", icon: "i-trash" }],
  },
  {
    label: "Agents",
    place: "catalogue",
    items: [{ href: "/agents", label: "Agents", icon: "i-agent" }],
  },
];

/** Groups with the pages this person cannot use removed. */
export function visibleNav(permissions: readonly string[] = []): NavGroup[] {
  // Both must hold: the page exists, and the person holds the permission the
  // API requires for it.
  const shown = (item: NavItem) => (
    item.built !== false
    && (!item.permission || permissions.includes(item.permission))
  );
  return NAV.map((group) => ({
    ...group,
    items: group.items.filter(shown),
  })).filter((group) => group.items.length > 0);
}

/**
 * The agents to list in Home's sidebar: every agent tool, except one the workspace adds first and hasn't added.
 * While that is still being checked it stays out, so it doesn't appear and then vanish.
 */
export function listedAgentGroups(groups: NavGroup[], added: Partial<Record<string, boolean | null>>): NavGroup[] {
  return groups.filter((group) => group.tool && (!group.addedAgent || added[group.addedAgent] === true));
}

/**
 * The sections of the tool whose group has this label, with the same
 * permissions as the sidebar. Empty when the person can use none of them.
 */
export function toolSections(
  label: string,
  permissions: readonly string[] = [],
): NavItem[] {
  const group = visibleNav(permissions).find((candidate) => candidate.label === label && candidate.tool);
  return group?.items ?? [];
}

/** Settings' sections in order: General, account, workspace, Desktop, privacy. Same permissions as the sidebar. */
export function settingsSections(permissions: readonly string[] = []): NavGroup[] {
  return visibleNav(permissions).filter((group) => group.place === "settings");
}

/** Where the profile menu's "Settings" goes. */
export const SETTINGS_HREF = "/settings/general";

/** True on every address of Settings, which opens the Settings window over Home. */
export function isSettingsPath(pathname: string): boolean {
  if (pathname === "/settings" || pathname.startsWith("/settings/")) return true;
  return NAV.some((group) => group.place === "settings" && group.items.some((item) => (
    item.match ? item.match(pathname) : pathname === item.href
  )));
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
  "/sales-operator": ["Overview", "Sales Agent"],
  "/sales-operator/conversations": ["Conversations", "Sales Agent"],
  "/sales-operator/leads": ["Leads", "Sales Agent"],
  "/sales-operator/channels": ["Channels", "Sales Agent"],
  "/sales-operator/knowledge": ["Company knowledge", "Sales Agent"],
  "/sales-operator/agent": ["Agent settings", "Sales Agent"],
  "/voice-agent": ["Overview", "Voice Agent"],
  "/voice-agent/test": ["Test call", "Voice Agent"],
  "/voice-agent/calls": ["Calls", "Voice Agent"],
  "/voice-agent/roles": ["Roles", "Voice Agent"],
  "/voice-agent/channels": ["Channels", "Voice Agent"],
  "/voice-agent/knowledge": ["Company knowledge", "Voice Agent"],
  "/voice-agent/settings": ["Agent settings", "Voice Agent"],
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
  "/settings/account": ["Account & data", "Privacy and data"],
  "/settings/general": ["General", "Settings"],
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
  "Setup": "nav.group.setup",
  "Conversations": "nav.conversations",
  "Leads": "nav.leads",
  "Channels": "nav.channels",
  "Agent settings": "nav.agentSettings",
  "Company knowledge": "nav.companyKnowledge",
  "Overview": "nav.desktopOverview",
  "Desktop app": "nav.desktopApp",
  "Devices": "nav.devices",
  "Agents": "nav.agents",
  "Activity log": "nav.activity",
  "Members": "nav.members",
  "Billing": "nav.billing",
  "Sales Agent": "nav.group.salesAgent",
  "Voice Agent": "nav.group.voiceAgent",
  "Test call": "nav.testCall",
  "Calls": "nav.calls",
  "Roles": "nav.roles",
  "Desktop": "nav.group.desktop",
  "Workspace": "nav.group.workspace",
  "Your account": "nav.group.account",
  "Privacy and data": "nav.group.privacy",
  "General": "nav.general",
  "Profile": "shell.title.profile",
  "Security": "shell.title.security",
  "Account & data": "shell.title.accountData",
  "Language": "shell.language",
  "Settings": "nav.settings",
  "Integrations": "shell.title.integrations",
};

/** The dictionary key for a navigation label, group heading, page title or breadcrumb. */
export function navLabelKey(label: string | null | undefined): MessageKey | null {
  return (label && LABEL_KEYS[label]) || null;
}

/** Something the tab bar's "+" can open: an agent as one tool, or a page. */
export type NewTabChoice = { href: string; label: string; icon: string; group: string | null; agent: boolean };

/**
 * What the tab bar's "+" offers, with the same permissions as the
 * sidebar. Home is left out: it is the pinned first tab and always open.
 */
export function newTabChoices(permissions: readonly string[] = []): NewTabChoice[] {
  return visibleNav(permissions).flatMap((group): NewTabChoice[] => {
    // Settings opens as a window from the profile menu, never as a tab.
    if (group.place === "settings") return [];
    if (group.tool) {
      return [{ href: group.tool.href, label: group.label ?? "", icon: group.tool.icon, group: null, agent: true }];
    }
    return group.items
      .filter((item) => item.href !== "/workspace")
      .map((item) => ({ href: item.href, label: item.label, icon: item.icon, group: group.label ?? null, agent: false }));
  });
}
