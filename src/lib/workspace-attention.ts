import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { AccountDesktopDevice } from "@/src/api/types";
import type { MessageKey } from "@/src/i18n/keys";
import type { Message } from "@/src/i18n/translate";
import { groupDevices, isSalesAgentNotAdded } from "@/src/lib/agent-status";
import type { DesktopConnectionSummary } from "@/src/lib/desktop-portal";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";

/**
 * Items that genuinely need the user to do something.
 *
 * Every item is derived from real API state — a channel error code, an expiring
 * authorization, a blocked device. Nothing here is invented, and an empty list
 * is a valid, common result.
 *
 * Tone is "info" by default. Routine setup work must not be dressed up as a
 * failure: only a real fault gets "warning".
 */

/** Matches the mock's three attention classes. */
export type AttentionTone = "critical" | "warning" | "info";

/**
 * "fault" is something that is broken or degraded right now. "setup" is work
 * that was never started.
 *
 * Home needs the distinction: while the setup checklist is on screen, setup
 * work belongs there and only there, so listing it again under "Needs
 * attention" made a new workspace look like a failing one.
 */
export type AttentionKind = "fault" | "setup";

export type AttentionItem = {
  id: string;
  kind: AttentionKind;
  tone: AttentionTone;
  title: Message;
  description: Message;
  actionLabel: MessageKey;
  /** null when the screen that would resolve this does not exist yet. */
  href: string | null;
};

const EXPIRY_WARNING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
/** A computer unused this long is worth a look: it may no longer be in use. */
const STALE_DEVICE_MS = 21 * 24 * 60 * 60 * 1000;

export function resolveAttentionItems(input: {
  channels: SalesChannelConnection[];
  channelsStatus: string;
  channelsError: { message: string; code?: string } | null;
  desktop: DesktopConnectionSummary;
  /** Raw devices, for the stale-computer check. */
  devices?: AccountDesktopDevice[];
  instagramEnabled: boolean;
  now: number;
}): AttentionItem[] {
  const items: AttentionItem[] = [];

  if (input.channelsStatus === "error" && isSalesAgentNotAdded(input.channelsError?.code)) {
    // Not a fault: the workspace simply has no Sales Agent yet.
    items.push({
      id: "sales-agent-not-added",
      kind: "setup",
      tone: "info",
      title: { key: "attention.notAdded.title" },
      description: { key: "attention.notAdded.text" },
      actionLabel: "attention.action.openAgents",
      href: "/agents",
    });
  } else if (input.channelsStatus === "error") {
    items.push({
      id: "channels-unavailable",
      kind: "fault",
      tone: "warning",
      title: { key: "attention.channelsUnavailable.title" },
      description: { key: "attention.channelsUnavailable.text" },
      actionLabel: "attention.action.openChannels",
      href: "/sales-operator/channels",
    });
  }

  for (const channel of input.channels) {
    if (channel.safeErrorCode) {
      items.push({
        id: `channel-error-${channel.id}`,
        kind: "fault",
        tone: "warning",
        title: { key: "attention.channelError.title", params: { name: channel.accountName || channel.provider } },
        description: channel.safeErrorMessage ? { text: channel.safeErrorMessage } : { key: "attention.channelError.text" },
        actionLabel: "attention.action.reviewChannel",
        href: "/sales-operator/channels",
      });
      continue;
    }

    if (channel.status === "paused" || (isChannelConnected(channel.status) && !channel.inboundIngestionEnabled)) {
      items.push({
        id: `channel-paused-${channel.id}`,
        kind: "fault",
        tone: "warning",
        title: { key: "attention.channelPaused.title", params: { name: channel.accountName || channel.provider } },
        description: { key: "attention.channelPaused.text" },
        actionLabel: "attention.action.openChannel",
        href: "/sales-operator/channels",
      });
      continue;
    }

    if (!isChannelConnected(channel.status)) {
      continue;
    }

    const expiresAt = channel.authorizationExpiresAt ? Date.parse(channel.authorizationExpiresAt) : NaN;
    if (Number.isFinite(expiresAt) && expiresAt - input.now < EXPIRY_WARNING_WINDOW_MS) {
      items.push({
        id: `channel-expiry-${channel.id}`,
        kind: "fault",
        tone: "info",
        title: { key: "attention.channelExpiry.title", params: { name: channel.accountName || channel.provider } },
        description: { key: "attention.channelExpiry.text" },
        actionLabel: "attention.action.refresh",
        href: "/sales-operator/channels",
      });
    }
  }

  const hasConnectedChannel = input.channels.some((channel) => isChannelConnected(channel.status));
  if (input.channelsStatus === "ready" && !hasConnectedChannel) {
    items.push({
      id: "no-channels",
      kind: "setup",
      tone: "info",
      title: { key: "attention.noChannels.title" },
      description: { key: "attention.noChannels.text" },
      actionLabel: "attention.action.connect",
      href: "/sales-operator/channels",
    });
  }

  if (!input.instagramEnabled) {
    items.push({
      id: "instagram-not-open",
      kind: "setup",
      tone: "info",
      title: { key: "attention.instagramPlan.title" },
      description: { key: "attention.instagramPlan.text" },
      actionLabel: "attention.action.openChannels",
      href: "/sales-operator/channels",
    });
  }

  // A computer that has not checked in for three weeks. Revoking it is the
  // routine answer, so this is information rather than a fault — but it is
  // worth surfacing, because an unused pairing is still a way in.
  for (const computer of groupDevices(input.devices ?? []).activeComputers) {
    const lastSeen = computer.latest.lastSeenAt ? Date.parse(computer.latest.lastSeenAt) : NaN;
    if (!Number.isFinite(lastSeen) || input.now - lastSeen < STALE_DEVICE_MS) continue;
    const weeks = Math.floor((input.now - lastSeen) / (7 * 24 * 60 * 60 * 1000));
    items.push({
      id: `device-stale-${computer.key}`,
      kind: "fault",
      tone: "info",
      title: { plural: "attention.deviceStale.title", count: weeks },
      description: computer.latest.name
        ? { key: "attention.deviceStale.text", params: { name: computer.latest.name } }
        : { key: "attention.deviceStale.unnamed" },
      actionLabel: "attention.action.review",
      href: "/settings/devices",
    });
  }

  if (input.desktop.state === "attention") {
    items.push({
      id: "desktop-attention",
      kind: "fault",
      tone: "warning",
      title: { key: "attention.desktop.title" },
      description: input.desktop.detail,
      actionLabel: "attention.action.devices",
      href: "/settings/devices",
    });
  }

  return items;
}
