/**
 * The console's top bar of open tabs, as a plain model.
 *
 * Ported from the Desktop app's WorkspaceTabsBar (apps/web/src/components in
 * ydeck_desktop), which works like a browser: one permanent tab on the left is
 * the parent workflow (Home), and every agent or page you open becomes a tab of
 * its own, like a folder you can come back to. An agent's tab remembers the
 * section you were last in, so switching tabs puts you back where you were.
 *
 * Kept free of React so the rules can be tested on their own; the component in
 * components/console/WorkspaceTabsBar.tsx only draws this state and stores it.
 */

export type WorkspaceTabKind = "home" | "agent" | "page";

export type WorkspaceTab = {
  /** Stable per destination: the same agent or page always reuses its tab. */
  id: string;
  kind: WorkspaceTabKind;
  /** Where the tab returns to: the last address opened inside it. */
  href: string;
};

export type WorkspaceTabsState = { tabs: WorkspaceTab[]; activeId: string };

export const HOME_TAB_ID = "home";
export const HOME_HREF = "/workspace";

/** At most this many tabs besides Home; the one used longest ago gives way. */
export const MAX_OPEN_TABS = 12;

const HOME_TAB: WorkspaceTab = { id: HOME_TAB_ID, kind: "home", href: HOME_HREF };

export const INITIAL_TABS: WorkspaceTabsState = { tabs: [HOME_TAB], activeId: HOME_TAB_ID };

/**
 * Agents that open as one tool. Each is one tab whatever section is open
 * inside it, which is what makes it read as a folder rather than a page.
 */
const AGENT_ROOTS: { id: string; root: string }[] = [
  { id: "agent:sales-operator", root: "/sales-operator" },
  { id: "agent:voice-agent", root: "/voice-agent" },
];

/**
 * Settings has no tab: it opens as a window over the page you are on. Opened
 * by its own address, the window shows over Home, so Home is the active tab.
 * Kept in step with the "settings" groups in components/console/nav.ts.
 */
const SETTINGS_ROOTS = ["/settings", "/activity", "/desktop-portal"];

function within(pathname: string, root: string) {
  return pathname === root || pathname.startsWith(`${root}/`);
}

/**
 * The tab a page belongs to, or null for an address that is not a console
 * page (the tab bar then leaves the state as it is).
 */
export function tabFor(address: string): WorkspaceTab | null {
  const pathname = address.split(/[?#]/)[0];
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.includes("\\")) return null;
  // The address without its query: a return from Instagram sign-in carries
  // one-time values in the query, and those must not be kept in the browser.
  const href = pathname;
  if (pathname === HOME_HREF) return { ...HOME_TAB };
  const agent = AGENT_ROOTS.find((candidate) => within(pathname, candidate.root));
  if (agent) return { id: agent.id, kind: "agent", href };
  if (SETTINGS_ROOTS.some((root) => within(pathname, root))) return { ...HOME_TAB };
  return { id: `page:${pathname}`, kind: "page", href };
}

/** Home first and only once, no duplicates, a known active tab. */
export function normalizeTabs(state: WorkspaceTabsState): WorkspaceTabsState {
  const seen = new Set<string>([HOME_TAB_ID]);
  const rest: WorkspaceTab[] = [];
  let home = HOME_TAB;
  for (const tab of state.tabs) {
    if (tab.id === HOME_TAB_ID) { home = { ...HOME_TAB, href: HOME_HREF }; continue; }
    if (seen.has(tab.id)) continue;
    seen.add(tab.id);
    rest.push(tab);
  }
  const tabs = [home, ...rest];
  const activeId = tabs.some((tab) => tab.id === state.activeId) ? state.activeId : HOME_TAB_ID;
  return { tabs, activeId };
}

/**
 * Show an address: its tab becomes active, opened at the end of the bar if it
 * was not open, and remembers this address as where it returns to.
 */
export function openRoute(state: WorkspaceTabsState, pathname: string): WorkspaceTabsState {
  const target = tabFor(pathname);
  if (!target) return state;
  const current = normalizeTabs(state);
  const existing = current.tabs.find((tab) => tab.id === target.id);
  if (existing) {
    if (existing.href === target.href && current.activeId === target.id) return current;
    return {
      tabs: current.tabs.map((tab) => (tab.id === target.id ? { ...tab, href: target.href } : tab)),
      activeId: target.id,
    };
  }
  let tabs = [...current.tabs, target];
  // Too many open: drop the oldest that is not the one being shown. The bar
  // stays readable, and nothing is lost — closing a tab only closes the view.
  while (tabs.length - 1 > MAX_OPEN_TABS) {
    const index = tabs.findIndex((tab) => tab.id !== HOME_TAB_ID && tab.id !== target.id);
    if (index < 0) break;
    tabs = tabs.filter((_, position) => position !== index);
  }
  return { tabs, activeId: target.id };
}

/**
 * Close a tab. Home cannot be closed. Closing the active tab shows its right
 * neighbour, or its left one when it was last — as a browser does.
 * `go` is the address to show next, or null when the view does not change.
 */
export function closeTab(state: WorkspaceTabsState, id: string): { state: WorkspaceTabsState; go: string | null } {
  const current = normalizeTabs(state);
  if (id === HOME_TAB_ID) return { state: current, go: null };
  const index = current.tabs.findIndex((tab) => tab.id === id);
  if (index < 0) return { state: current, go: null };
  const tabs = current.tabs.filter((tab) => tab.id !== id);
  if (current.activeId !== id) return { state: { tabs, activeId: current.activeId }, go: null };
  const next = tabs[index] ?? tabs[index - 1] ?? tabs[0];
  return { state: { tabs, activeId: next.id }, go: next.href };
}

/** Close every tab but Home and the one given, as "Close other tabs" does. */
export function closeOtherTabs(state: WorkspaceTabsState, keepId: string): WorkspaceTabsState {
  const current = normalizeTabs(state);
  const tabs = current.tabs.filter((tab) => tab.id === HOME_TAB_ID || tab.id === keepId);
  return normalizeTabs({ tabs, activeId: keepId });
}

/** Move a tab to another place in the bar. Home stays pinned first. */
export function moveTab(state: WorkspaceTabsState, id: string, toIndex: number): WorkspaceTabsState {
  const current = normalizeTabs(state);
  const from = current.tabs.findIndex((tab) => tab.id === id);
  if (from <= 0) return current;
  const tabs = [...current.tabs];
  const [moved] = tabs.splice(from, 1);
  const to = Math.min(Math.max(1, toIndex), tabs.length);
  tabs.splice(to, 0, moved);
  return { ...current, tabs };
}

/** Saved per workspace: each workspace has its own agents, so its own tabs. */
export function tabsStorageKey(workspaceId: string) {
  return `ydeck:workspace-tabs:v1:${workspaceId}`;
}

/**
 * Read saved tabs, keeping only what could have been written by this code.
 * Anything else (an old shape, a hand-edited value, an outside address) is
 * dropped rather than trusted: a tab's address is followed when clicked.
 */
export function parseSavedTabs(raw: string | null): WorkspaceTabsState {
  if (!raw) return INITIAL_TABS;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return INITIAL_TABS; }
  if (!value || typeof value !== "object") return INITIAL_TABS;
  const { tabs, activeId } = value as { tabs?: unknown; activeId?: unknown };
  if (!Array.isArray(tabs)) return INITIAL_TABS;
  const kept: WorkspaceTab[] = [];
  for (const item of tabs.slice(0, MAX_OPEN_TABS + 1)) {
    if (!item || typeof item !== "object") continue;
    const href = (item as { href?: unknown }).href;
    if (typeof href !== "string") continue;
    const tab = tabFor(href);
    // The id and kind are worked out again from the address, never read back.
    if (tab && tab.id === (item as { id?: unknown }).id) kept.push(tab);
  }
  return normalizeTabs({ tabs: kept, activeId: typeof activeId === "string" ? activeId : HOME_TAB_ID });
}
