import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { UsageSummary, WorkspaceBillingSummary } from "@/src/api/types";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";

/**
 * Everything Home displays, derived from real API state.
 *
 * Home previously computed its own answers inline, which let it disagree with
 * the pages it links to: the checklist counted every channel record while the
 * Sales Agent card counted connected ones, so "Connect a customer channel"
 * could show as done with nothing connected. These functions are the single
 * source for both, and they are pure so each rule has a test.
 *
 * Unknown is never treated as done. A step only passes on positive evidence —
 * while security or channels are still loading, the step stays pending. Showing
 * a green check we cannot justify is worse than showing a step the user has
 * already finished.
 */

export type ChecklistStep = {
  id: string;
  done: boolean;
  title: string;
  text: string;
  href: string;
  action: string;
};

export type ChecklistInput = {
  /** Physical computers, not pairings — groupDevices().computerCount. */
  computerCount: number;
  /** Security summary first, user record as fallback; null when neither is loaded. */
  emailVerified: boolean | null;
  passwordConfigured: boolean | null;
  /** Channels whose status is "connected" — the same count the Sales Agent card shows. */
  connectedChannelCount: number;
  /** null while the member list is unknown. */
  memberCount: number | null;
  /** Sign-in methods on the account, used to word the password step. */
  authenticationMethods?: string[] | null;
};

export function resolveChecklist(input: ChecklistInput): ChecklistStep[] {
  return [
    {
      id: "desktop",
      done: input.computerCount > 0,
      title: "Pair YDeck Desktop",
      text: input.computerCount > 0
        ? `${input.computerCount} computer${input.computerCount > 1 ? "s" : ""} paired`
        : "Install Desktop and pair it with this account.",
      href: "/settings/devices",
      action: "Pair",
    },
    {
      id: "email",
      done: input.emailVerified === true,
      title: "Verify your email",
      text: "Needed for account recovery.",
      href: "/settings/security",
      action: "Verify",
    },
    {
      id: "channel",
      done: input.connectedChannelCount > 0,
      title: "Connect a customer channel",
      text: "Instagram business account. Sales Agent starts with replies off.",
      href: "/sales-operator/channels",
      action: "Connect",
    },
    {
      id: "password",
      done: input.passwordConfigured === true,
      title: "Set a password",
      // The mock's wording, used when we can see that Google is the only way
      // in. Otherwise the general sentence, because asserting how someone
      // signed up when we cannot tell would be a guess.
      text: (input.authenticationMethods ?? []).includes("google")
        ? "You signed up with Google; a password is a backup sign-in."
        : "A password is a backup sign-in if you have not set one.",
      href: "/settings/security",
      action: "Set password",
    },
    {
      id: "members",
      done: (input.memberCount ?? 0) > 1,
      title: "Invite a teammate",
      text: "Supervision works best with your sales team in the workspace.",
      href: "/settings/access",
      action: "Invite",
    },
  ];
}

/**
 * The greeting subtitle.
 *
 * Structured so the "channels are handling conversations" sentence is
 * unreachable without a connected channel: the claim and its evidence are in
 * the same condition rather than in separate branches that can drift.
 */
export function resolveHomeSubtitle(input: {
  workspaceName: string | null;
  setupComplete: boolean;
  connectedChannelCount: number;
  ready: boolean;
  /** A channel is erroring, paused, or its authorization is expiring. */
  faultCount: number;
  /** Conversations waiting for a person, from the overview endpoint. */
  waiting?: number | null;
}): string {
  const workspace = input.workspaceName?.trim() || "your workspace";

  // The server reports how many conversations are waiting for a person. When
  // it does, say so: that is the most useful sentence on the page.
  if (input.setupComplete && input.connectedChannelCount > 0 && (input.waiting ?? 0) > 0) {
    const waiting = input.waiting as number;
    return waiting === 1
      ? "1 customer is waiting for your team. Sales Agent is handling the rest."
      : `${waiting} customers are waiting for your team. Sales Agent is handling the rest.`;
  }

  if (input.setupComplete && input.connectedChannelCount > 0) {
    // A connected channel is not the same as a working one. Saying everything
    // is handled while a channel is down contradicts the status pill directly
    // above it, and is the same overclaim as naming channels that do not exist.
    if (input.faultCount > 0) {
      return input.faultCount === 1
        ? "One thing needs your attention before Sales Agent is fully covered."
        : `${input.faultCount} things need your attention before Sales Agent is fully covered.`;
    }
    return "Sales Agent is handling every conversation.";
  }
  if (!input.ready) {
    return "Checking your workspace…";
  }
  return `Finish setting up ${workspace} to put Sales Agent to work.`;
}

/** "—" when there is no connected channel: there is nothing for replies to be on for. */
export function resolveAutoReplies(channels: Pick<SalesChannelConnection, "status" | "automatedRepliesEnabled">[]) {
  const connected = channels.filter((channel) => isChannelConnected(channel.status));
  if (connected.length === 0) return "—";
  return connected.some((channel) => channel.automatedRepliesEnabled) ? "On" : "Off";
}

export type HomeMeter = {
  id: string;
  label: string;
  used: number;
  limit: number | null;
  /** Shown instead of "used / limit" when the plan has no allowance at all. */
  zeroLabel?: string;
};

const METRIC_MATCHERS: { id: string; label: string; match: (metric: string) => boolean; zeroLabel?: string }[] = [
  { id: "slides", label: "Slides this month", match: (m) => m.includes("slide") },
  { id: "members", label: "Team members", match: (m) => m.includes("member") || m.includes("seat") },
  { id: "channels", label: "Sales Agent channels", match: (m) => m.includes("channel"), zeroLabel: "Not in plan" },
];

/**
 * The three meters the mock shows, read from billing usage.
 *
 * Metric keys come from the API, so they are matched rather than hard-coded.
 * When billing has no row for a metric we fall back to the count we can prove
 * locally (members, connected channels) with an unknown limit — a real number
 * with no ceiling, never an invented ceiling.
 */
export function resolveHomeMeters(input: {
  usage: UsageSummary[];
  memberCount: number | null;
  connectedChannelCount: number;
}): HomeMeter[] {
  const fallbacks: Record<string, number | null> = {
    members: input.memberCount,
    channels: input.connectedChannelCount,
    slides: null,
  };

  return METRIC_MATCHERS.map((matcher) => {
    const row = input.usage.find((item) => matcher.match(item.metric.toLowerCase()));
    const fallback = fallbacks[matcher.id];
    return {
      id: matcher.id,
      label: matcher.label,
      used: row?.used ?? fallback ?? 0,
      limit: row?.limit ?? null,
      zeroLabel: matcher.zeroLabel,
    };
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formatted without toLocaleDateString so server and client render the same string. */
export function formatPlanDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "Renews 1 Nov 2026", "Ends 1 Nov 2026", or "No payment method". */
export function resolvePlanRenewal(summary: WorkspaceBillingSummary | null): string {
  if (!summary) return "No payment method";
  const { subscription, payment } = summary;

  if (subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd) {
    const ends = formatPlanDate(subscription.currentPeriodEnd);
    if (ends) return `Ends ${ends}`;
  }

  const next = payment?.nextPaymentAt ?? subscription.currentPeriodEnd ?? null;
  const renews = next ? formatPlanDate(next) : null;
  if (renews) return `Renews ${renews}`;

  return "No payment method";
}

export function resolvePlanName(summary: WorkspaceBillingSummary | null, status: string): string {
  const name = summary?.subscription.planName ?? summary?.subscription.planKey ?? null;
  if (name) return name;
  return status === "loading" || status === "idle" ? "Loading" : "Unavailable";
}
