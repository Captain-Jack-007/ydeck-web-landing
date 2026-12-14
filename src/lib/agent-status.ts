import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { Tone } from "@/components/ui";
import type { MessageKey } from "@/src/i18n/keys";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";

/**
 * Sales Agent status for the sidebar footer.
 *
 * Mirrors agentStatus()/chHealth() in docs/redesign/ydeck-console.html, but
 * reads real channel records instead of mock state. Derived only — there is no
 * agent-status endpoint, so this is the honest best signal available.
 */

/** `detail` is the one sentence under the sidebar status: what this state means
 *  for the user, and where to go about it. Both are dictionary keys. */
export type AgentStatus = { tone: Tone; label: MessageKey; detail: MessageKey };

const state = (tone: Tone, label: MessageKey): AgentStatus => ({ tone, label, detail: `${label}.detail` as MessageKey });

const EXPIRY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Errors that mean the workspace has no Sales Agent to report on, rather than
 * a failure to read it. A Free-plan workspace that never added the agent gets
 * SALES_OPERATOR_NOT_INSTALLED from the channels route; calling that
 * "Status unavailable" read as an outage when nothing was wrong.
 */
export function isSalesAgentNotAdded(code: string | null | undefined): boolean {
  return code === "SALES_OPERATOR_NOT_INSTALLED" || code === "SALES_OPERATOR_FEATURE_DISABLED";
}

export function resolveAgentStatus(input: {
  channels: SalesChannelConnection[];
  status: string;
  instagramEnabled: boolean;
  /** The code of the channel-load error, when there was one. */
  errorCode?: string | null;
  now?: number;
}): AgentStatus {
  const now = input.now ?? Date.now();

  if (input.status === "error" && isSalesAgentNotAdded(input.errorCode)) return state("idle", "status.notAdded");
  // Unknown beats everything else: never imply the agent is working when we
  // could not load the state it depends on.
  if (input.status === "error") return state("idle", "status.unavailable");
  if (input.status === "loading" || input.status === "idle") return state("idle", "status.checking");

  const connected = input.channels.filter((channel) => isChannelConnected(channel.status) || channel.status === "paused");

  if (connected.length === 0) {
    return input.instagramEnabled ? state("idle", "status.needsChannel") : state("idle", "status.notEnabled");
  }

  if (connected.some((channel) => channel.safeErrorCode)) {
    return state("crit", "status.notReceiving");
  }

  if (connected.every((channel) => channel.status === "paused" || !channel.inboundIngestionEnabled)) {
    return state("warn", "status.paused");
  }

  const expiringSoon = connected.some((channel) => {
    const expiresAt = channel.authorizationExpiresAt ? Date.parse(channel.authorizationExpiresAt) : NaN;
    return Number.isFinite(expiresAt) && expiresAt - now < EXPIRY_WINDOW_MS;
  });
  if (expiringSoon) return state("warn", "status.attention");

  return state("ok", "status.onShift");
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
  const byName = new Map<string, T[]>();

  // Every device is grouped, not just the active ones: the Devices page has to
  // show a revoked or blocked pairing, and dropping it here would make it
  // disappear from the only screen where it can be dealt with.
  for (const device of devices) {
    const key = (device.name ?? "Unknown computer").trim().toLowerCase();
    const list = byName.get(key) ?? [];
    list.push(device);
    byName.set(key, list);
  }

  const newestFirst = (a: T, b: T) => {
    const at = a.lastSeenAt ? Date.parse(a.lastSeenAt) : 0;
    const bt = b.lastSeenAt ? Date.parse(b.lastSeenAt) : 0;
    return bt - at;
  };

  const computers = [...byName.entries()].map(([key, group]) => {
    const pairings = [...group].sort(newestFirst);
    const active = pairings.filter((device) => device.status === "active");
    return {
      key,
      /** Newest active pairing, or the newest of any state when none is active. */
      latest: active[0] ?? pairings[0],
      pairings,
      active,
      /** Active pairings beyond the newest — the ones safe to tidy up. */
      older: active.slice(1),
      hasActive: active.length > 0,
    };
  });

  const activeComputers = computers.filter((computer) => computer.hasActive);

  return {
    computers,
    activeComputers,
    /** Physical machines with at least one working pairing. */
    computerCount: activeComputers.length,
    pairingCount: devices.filter((device) => device.status === "active").length,
    /** Active pairings beyond the newest one, across every computer. */
    staleCount: activeComputers.reduce((total, computer) => total + computer.older.length, 0),
  };
}

/**
 * What to tell a person whose "Add Sales Agent" was refused, and where to send
 * them next. Every refusal ends in an action: ask the owner, or try again.
 * None of them sends the person to plans or asks them to request access.
 */
export type AddSalesAgentRefusal = {
  message: MessageKey;
  next: "owner" | "retry";
};

export function resolveAddSalesAgentRefusal(code: string | null | undefined, status?: number): AddSalesAgentRefusal {
  switch (code) {
    // Adding Sales Agent is automatic for every workspace on every plan: no plan, flag or access request
    // stands in the way. A refusal over the plan, a flag or the release means something went wrong on our
    // side, so the person is asked to try again, never to ask for access.
    case "SALES_OPERATOR_ENTITLEMENT_REQUIRED":
    case "ENTITLEMENT_REQUIRED":
    case "AGENT_LICENSE_REQUIRED":
    case "SALES_OPERATOR_FEATURE_DISABLED":
    case "FEATURE_FLAG_DISABLED":
    case "SALES_OPERATOR_RELEASE_UNAVAILABLE":
    case "SALES_OPERATOR_RELEASE_INVALID":
      return { message: "addAgent.error.generic", next: "retry" };
    case "WORKSPACE_PERMISSION_REQUIRED":
    case "FORBIDDEN":
      return { message: "addAgent.error.owner", next: "owner" };
    default:
      if (status === 403) return { message: "addAgent.error.owner", next: "owner" };
      return { message: "addAgent.error.generic", next: "retry" };
  }
}
