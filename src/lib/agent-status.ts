import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { Tone } from "@/components/ui";

/**
 * Sales Agent status for the sidebar footer.
 *
 * Mirrors agentStatus()/chHealth() in docs/redesign/ydeck-console.html, but
 * reads real channel records instead of mock state. Derived only — there is no
 * agent-status endpoint, so this is the honest best signal available.
 */

export type AgentStatus = { tone: Tone; label: string };

const EXPIRY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function resolveAgentStatus(input: {
  channels: SalesChannelConnection[];
  status: string;
  instagramEnabled: boolean;
  now?: number;
}): AgentStatus {
  const now = input.now ?? Date.now();

  // Unknown beats everything: never imply the agent is working when we could
  // not load the state it depends on.
  if (input.status === "error") return { tone: "idle", label: "Status unavailable" };
  if (input.status === "loading" || input.status === "idle") return { tone: "idle", label: "Checking" };

  const connected = input.channels.filter((channel) => channel.status === "connected" || channel.status === "paused");

  if (connected.length === 0) {
    return input.instagramEnabled
      ? { tone: "idle", label: "Needs a channel" }
      : { tone: "idle", label: "Not enabled" };
  }

  if (connected.some((channel) => channel.safeErrorCode)) {
    return { tone: "crit", label: "Not receiving messages" };
  }

  if (connected.every((channel) => channel.status === "paused" || !channel.inboundIngestionEnabled)) {
    return { tone: "warn", label: "Paused" };
  }

  const expiringSoon = connected.some((channel) => {
    const expiresAt = channel.authorizationExpiresAt ? Date.parse(channel.authorizationExpiresAt) : NaN;
    return Number.isFinite(expiresAt) && expiresAt - now < EXPIRY_WINDOW_MS;
  });
  if (expiringSoon) return { tone: "warn", label: "Needs attention" };

  return { tone: "ok", label: "On shift" };
}

/**
 * Desktop computers vs pairings.
 *
 * One physical machine can hold many pairings, and the console previously
 * disagreed with itself about this: Home counted pairings, Devices listed each
 * pairing as a separate computer, Security counted neither. Every surface must
 * use this one selector so the three screens cannot drift again.
 */
export function groupDevices<T extends { name?: string | null; status?: string; lastSeenAt?: string | null }>(devices: T[]) {
  const active = devices.filter((device) => device.status === "active");
  const byName = new Map<string, T[]>();

  for (const device of active) {
    const key = (device.name ?? "Unknown computer").trim().toLowerCase();
    const list = byName.get(key) ?? [];
    list.push(device);
    byName.set(key, list);
  }

  const computers = [...byName.entries()].map(([, pairings]) => {
    const sorted = [...pairings].sort((a, b) => {
      const at = a.lastSeenAt ? Date.parse(a.lastSeenAt) : 0;
      const bt = b.lastSeenAt ? Date.parse(b.lastSeenAt) : 0;
      return bt - at;
    });
    return { latest: sorted[0], pairings: sorted, older: sorted.slice(1) };
  });

  return {
    computers,
    computerCount: computers.length,
    pairingCount: active.length,
    /** Pairings beyond the newest one, across every computer. */
    staleCount: computers.reduce((total, computer) => total + computer.older.length, 0),
  };
}
