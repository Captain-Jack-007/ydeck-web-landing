import type { AccountSession } from "@/src/api/types";

/**
 * Browser sessions grouped by the browser they belong to.
 *
 * A session is created per sign-in, not per browser, so one person on one
 * laptop accumulates dozens of them. Listing each as its own row made a normal
 * account look compromised — "76 active sessions" is alarming, and the honest
 * reading is "one browser, signed in many times and never signed out".
 *
 * Grouping is by what the user can actually recognise (browser, platform,
 * place). Sessions are never merged across those, so a genuinely unfamiliar
 * sign-in stays its own row and remains revocable.
 */

export type SessionGroup = {
  id: string;
  label: string;
  detail: string;
  /** Sessions in this group, newest first. */
  sessions: AccountSession[];
  count: number;
  /** True when the session this browser is using is in the group. */
  current: boolean;
  lastUsedAt: string | null;
};

function describe(session: AccountSession) {
  const browser = session.browser?.trim() || session.deviceName?.trim() || null;
  const platform = session.platform?.trim() || null;
  const label = browser && platform ? `${browser} on ${platform}` : browser ?? platform ?? "Browser session";
  return { label, location: session.approximateLocation?.trim() || null };
}

function timeOf(session: AccountSession) {
  const raw = session.lastSeenAt ?? session.createdAt ?? null;
  const parsed = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function groupSessions(sessions: AccountSession[]): SessionGroup[] {
  const groups = new Map<string, SessionGroup>();

  for (const session of sessions) {
    const { label, location } = describe(session);
    const key = `${label}|${location ?? ""}`.toLowerCase();
    const existing = groups.get(key);

    if (existing) {
      existing.sessions.push(session);
      existing.count += 1;
      existing.current = existing.current || session.current === true;
      continue;
    }

    groups.set(key, {
      id: key,
      label,
      detail: location ?? "Location unavailable",
      sessions: [session],
      count: 1,
      current: session.current === true,
      lastUsedAt: null,
    });
  }

  return [...groups.values()]
    .map((group) => {
      const sorted = [...group.sessions].sort((a, b) => timeOf(b) - timeOf(a));
      return { ...group, sessions: sorted, lastUsedAt: sorted[0]?.lastSeenAt ?? sorted[0]?.createdAt ?? null };
    })
    // The browser you are reading this in goes first; then most recently used.
    .sort((a, b) => {
      if (a.current !== b.current) return a.current ? -1 : 1;
      return timeOf(b.sessions[0]) - timeOf(a.sessions[0]);
    });
}

/**
 * Sessions beyond the newest one in each group — old sign-ins that were never
 * ended. Used to tell the user what "sign out everywhere" will actually clear.
 */
export function staleSessionCount(groups: SessionGroup[]): number {
  return groups.reduce((total, group) => total + Math.max(0, group.count - 1), 0);
}
