import type { WorkspaceBillingSummary } from "@/src/api/types";
import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { MessageKey } from "@/src/i18n/keys";
import type { Message } from "@/src/i18n/translate";
import type { DesktopConnectionSummary } from "@/src/lib/desktop-portal";
import { isSalesAgentNotAdded } from "@/src/lib/agent-status";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";

/**
 * The YDeck agent catalogue.
 *
 * One declaration per agent so Home, /agents and any future surface render the
 * same facts from the same place. Availability is deliberately NOT inferred
 * from entitlement flags alone: the API exposes flags (report_intelligence_*,
 * 1C, SAP) for capabilities that have no product surface yet, and PRODUCT.md
 * requires those to read as "Coming soon" rather than as usable agents.
 *
 * To add an agent: add an entry, give it `availability: "available"` only once
 * it has a real destination, and return live status from `resolveAgentStatus`.
 */

export type AgentAvailability = "available" | "coming_soon";

export type AgentStatusTone = "active" | "attention" | "setup" | "neutral";

export type AgentDefinition = {
  id: string;
  /** A product name is written the same in every language; a planned agent's working name is a key. */
  name: Message;
  /** One line, concrete, no marketing claims. */
  description: MessageKey;
  availability: AgentAvailability;
  /** Only set for available agents. */
  href?: string;
};

export type AgentStatus = {
  tone: AgentStatusTone;
  /** Short status word shown in the badge. */
  label: MessageKey;
  /** Optional supporting metadata line. Omitted when nothing real is known. */
  detail?: Message;
};

export const AGENTS: AgentDefinition[] = [
  {
    id: "sales-operator",
    name: { text: "Sales Agent" },
    description: "agents.sales-operator.text",
    availability: "available",
    href: "/sales-operator",
  },
  {
    id: "voice-agent",
    name: { text: "Voice Agent" },
    description: "agents.voice-agent.text",
    availability: "available",
    href: "/voice-agent",
  },
  {
    id: "desktop",
    name: { text: "YDeck Desktop" },
    description: "agents.desktop.text",
    availability: "available",
    href: "/desktop-portal",
  },
  {
    id: "report",
    name: { key: "agents.report.name" },
    description: "agents.report.text",
    availability: "coming_soon",
  },
  {
    id: "company-intelligence",
    name: { key: "agents.company-intelligence.name" },
    description: "agents.company-intelligence.text",
    availability: "coming_soon",
  },
  {
    id: "finance",
    name: { key: "agents.finance.name" },
    description: "agents.finance.text",
    availability: "coming_soon",
  },
  {
    id: "operations",
    name: { key: "agents.operations.name" },
    description: "agents.operations.text",
    availability: "coming_soon",
  },
];

export function isChannelHealthy(connection: SalesChannelConnection) {
  return isChannelConnected(connection.status) && !connection.safeErrorCode;
}

export function countConnectedChannels(connections: SalesChannelConnection[]) {
  return connections.filter((connection) => isChannelConnected(connection.status)).length;
}

/**
 * Live status for one agent, derived only from data the API really returns.
 * Anything unknown stays `neutral` with no invented detail line.
 */
export function resolveAgentStatus(
  agent: AgentDefinition,
  context: {
    channels: SalesChannelConnection[];
    channelsStatus: string;
    /** The code of the channel-load error, when there was one. */
    channelsErrorCode?: string | null;
    desktop: DesktopConnectionSummary;
    /** Voice Agent: whether the workspace added it (null while checking) and whether a language can speak. */
    voice?: { added: boolean | null; speechReady: boolean };
  },
): AgentStatus {
  if (agent.availability === "coming_soon") {
    return { tone: "neutral", label: "agents.status.comingSoon" };
  }

  if (agent.id === "sales-operator") {
    if (context.channelsStatus === "loading" || context.channelsStatus === "idle") {
      return { tone: "neutral", label: "agents.status.checking" };
    }
    if (context.channelsStatus === "error" && isSalesAgentNotAdded(context.channelsErrorCode)) {
      return { tone: "neutral", label: "agents.status.notAdded" };
    }
    if (context.channelsStatus === "error") {
      return { tone: "neutral", label: "agents.status.unavailable" };
    }

    const connected = context.channels.filter((channel) => isChannelConnected(channel.status));
    if (connected.length === 0) {
      return { tone: "setup", label: "agents.status.needsSetup", detail: { key: "agents.status.noChannels" } };
    }

    const unhealthy = connected.filter((channel) => Boolean(channel.safeErrorCode));
    if (unhealthy.length > 0) {
      return {
        tone: "attention",
        label: "agents.status.needsAttention",
        detail: { key: "agents.status.channelsNeedCheck", params: { bad: unhealthy.length, total: connected.length } },
      };
    }

    const replying = connected.filter((channel) => channel.automatedRepliesEnabled).length;
    return {
      tone: "active",
      label: "agents.status.active",
      detail: replying > 0
        ? { plural: "agents.status.repliesOn", count: connected.length, params: { replying } }
        : { plural: "agents.status.repliesOff", count: connected.length },
    };
  }

  if (agent.id === "desktop") {
    const { state, activeCount } = context.desktop;
    if (state === "loading") {
      return { tone: "neutral", label: "agents.status.checking" };
    }
    if (state === "connected") {
      return {
        tone: "active",
        label: "agents.status.connected",
        detail: { plural: "agents.status.devices", count: activeCount },
      };
    }
    if (state === "attention") {
      return { tone: "attention", label: "agents.status.needsAttention", detail: { key: "agents.status.deviceReview" } };
    }
    if (state === "unavailable") {
      return { tone: "neutral", label: "agents.status.unavailable" };
    }
    return { tone: "setup", label: "agents.status.notPaired", detail: { key: "agents.status.noDevice" } };
  }

  if (agent.id === "voice-agent" && context.voice) {
    if (context.voice.added === null) return { tone: "neutral", label: "agents.status.checking" };
    if (!context.voice.added) return { tone: "neutral", label: "agents.status.notAdded" };
    if (!context.voice.speechReady) {
      return { tone: "setup", label: "agents.status.needsSetup", detail: { key: "agents.status.voiceSpeech" } };
    }
    return { tone: "active", label: "agents.status.added", detail: { key: "agents.status.voiceBrowserTests" } };
  }

  return { tone: "neutral", label: "agents.status.available" };
}

/**
 * Splits the catalogue into the agents this workspace has, the ones it can add, and the planned ones. An agent is
 * "to add" only when the server says it isn't added; while that is unknown it stays with the workspace's agents.
 */
export function groupAgents(agents: AgentDefinition[], added: Partial<Record<string, boolean | null>>) {
  const available = agents.filter((agent) => agent.availability === "available");
  return {
    inWorkspace: available.filter((agent) => added[agent.id] !== false),
    toAdd: available.filter((agent) => added[agent.id] === false),
    planned: agents.filter((agent) => agent.availability === "coming_soon"),
  };
}

/** True when the workspace's plan actually grants the Sales Operator agent. */
export function hasSalesOperatorEntitlement(summary: WorkspaceBillingSummary | null) {
  const flags = summary?.entitlements?.booleans;
  if (!flags) {
    return true; // unknown entitlements must not hide a working product
  }
  return flags["sales_operator"] !== false;
}
