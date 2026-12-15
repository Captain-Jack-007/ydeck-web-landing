import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { UsageSummary, WorkspaceBillingSummary } from "@/src/api/types";
import type { MessageKey } from "@/src/i18n/keys";
import { INTL_LOCALE, type Locale } from "@/src/i18n/locales";
import type { Message } from "@/src/i18n/translate";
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
  /**
   * Optional steps are shown but do not hold setup open. Only the steps that
   * lead to Sales Agent's first real reply decide whether setup is finished.
   */
  optional?: boolean;
  title: MessageKey;
  text: Message;
  href: string;
  action: MessageKey;
};

export type ChecklistInput = {
  /** Security summary first, user record as fallback; null when neither is loaded. */
  emailVerified: boolean | null;
  passwordConfigured: boolean | null;
  /** Channels whose status is "connected" — the same count the Sales Agent card shows. */
  connectedChannelCount: number;
  /** resolveAutoReplies(): "on" when any connected channel answers on its own, null with no channel. */
  automatedReplies: "on" | "off" | null;
  /** Sign-in methods on the account, used to word the password step. */
  authenticationMethods?: string[] | null;
};

/**
 * The setup list on Home, in the order a new workspace does it.
 *
 * Every required step moves the workspace toward Sales Agent's first real
 * reply, so a person who finishes the list has a working agent. Desktop pairing
 * and inviting a teammate are not here: no Desktop build is published, and the
 * console cannot invite anyone yet, so either would hold setup open forever.
 * They come back when they can be done.
 */
export function resolveChecklist(input: ChecklistInput): ChecklistStep[] {
  return [
    {
      id: "email",
      done: input.emailVerified === true,
      title: "home.step.email.title",
      text: { key: "home.step.email.text" },
      href: "/settings/security",
      action: "home.step.email.action",
    },
    {
      id: "channel",
      done: input.connectedChannelCount > 0,
      title: "home.step.channel.title",
      text: { key: "home.step.channel.text" },
      href: "/sales-operator/channels",
      action: "home.step.channel.action",
    },
    {
      id: "replies",
      done: input.automatedReplies === "on",
      title: "home.step.replies.title",
      text: { key: "home.step.replies.text" },
      href: "/sales-operator/channels",
      action: "home.step.replies.action",
    },
    {
      id: "password",
      done: input.passwordConfigured === true,
      optional: true,
      title: "home.step.password.title",
      // The mock's wording, used when we can see that Google is the only way
      // in. Otherwise the general sentence, because asserting how someone
      // signed up when we cannot tell would be a guess.
      text: { key: (input.authenticationMethods ?? []).includes("google") ? "home.step.password.google" : "home.step.password.general" },
      href: "/settings/security",
      action: "home.step.password.action",
    },
  ];
}

/** Setup is finished when every required step is done; optional ones never hold it open. */
export function isSetupComplete(steps: Pick<ChecklistStep, "done" | "optional">[]): boolean {
  return steps.every((step) => step.optional || step.done);
}

/** Counts for the progress bar: required steps only, so the bar can reach the end. */
export function setupProgress(steps: Pick<ChecklistStep, "done" | "optional">[]): { done: number; total: number } {
  const required = steps.filter((step) => !step.optional);
  return { done: required.filter((step) => step.done).length, total: required.length };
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
}): Message {

  // The server reports how many conversations are waiting for a person. When
  // it does, say so: that is the most useful sentence on the page.
  if (input.setupComplete && input.connectedChannelCount > 0 && (input.waiting ?? 0) > 0) {
    return { plural: "home.subtitle.waiting", count: input.waiting as number };
  }

  if (input.setupComplete && input.connectedChannelCount > 0) {
    // A connected channel is not the same as a working one. Saying everything
    // is handled while a channel is down contradicts the status pill directly
    // above it, and is the same overclaim as naming channels that do not exist.
    if (input.faultCount > 0) return { plural: "home.subtitle.faults", count: input.faultCount };
    return { key: "home.subtitle.handling" };
  }
  if (!input.ready) return { key: "home.subtitle.checking" };
  // No name to show: "your workspace", in the reader's language.
  const workspace = input.workspaceName?.trim();
  return workspace ? { key: "home.subtitle.finish", params: { workspace } } : { key: "home.subtitle.finishUnnamed" };
}

/** null when there is no connected channel: there is nothing for replies to be on for, and the card shows a dash. */
export function resolveAutoReplies(channels: Pick<SalesChannelConnection, "status" | "automatedRepliesEnabled">[]): "on" | "off" | null {
  const connected = channels.filter((channel) => isChannelConnected(channel.status));
  if (connected.length === 0) return null;
  return connected.some((channel) => channel.automatedRepliesEnabled) ? "on" : "off";
}

export type HomeMeter = {
  id: string;
  label: MessageKey;
  used: number;
  limit: number | null;
  /** Shown instead of "used / limit" when the plan has no allowance at all. */
  zeroLabel?: MessageKey;
};

const METRIC_MATCHERS: { id: string; label: MessageKey; match: (metric: string) => boolean; zeroLabel?: MessageKey }[] = [
  { id: "members", label: "home.meter.members", match: (m) => m.includes("member") || m.includes("seat") },
  { id: "channels", label: "home.meter.channels", match: (m) => m.includes("channel"), zeroLabel: "home.meter.notInPlan" },
];

/**
 * The plan card's meters: credits this period, team members and channels.
 *
 * Credits come from the credits balance, and only when credits are charged and
 * the plan grants an allowance (`creditsMeter`); otherwise there is no credits
 * meter at all, never a 0 that reads as "none left". Slides are not a meter:
 * YDeck charges for what agents do, in credits.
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
  credits?: { used: number; limit: number } | null;
}): HomeMeter[] {
  const fallbacks: Record<string, number | null> = {
    members: input.memberCount,
    channels: input.connectedChannelCount,
  };

  const credits: HomeMeter[] = input.credits
    ? [{ id: "credits", label: "home.meter.credits", used: input.credits.used, limit: input.credits.limit }]
    : [];
  return [...credits, ...METRIC_MATCHERS.map((matcher) => {
    const row = input.usage.find((item) => matcher.match(item.metric.toLowerCase()));
    const fallback = fallbacks[matcher.id];
    return {
      id: matcher.id,
      label: matcher.label,
      used: row?.used ?? fallback ?? 0,
      limit: row?.limit ?? null,
      zeroLabel: matcher.zeroLabel,
    };
  })];
}

/**
 * A day, month and year in the reader's language ("1 Nov 2026"). In UTC and with the language named, never
 * the machine's own, so the server and the browser write the same string.
 */
export function formatPlanDate(iso: string, locale: Locale = "en"): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

/** "Renews 1 Nov 2026", "Ends 1 Nov 2026", or "No payment method". */
export function resolvePlanRenewal(summary: WorkspaceBillingSummary | null, locale: Locale = "en"): Message {
  if (!summary) return { key: "home.plan.noPayment" };
  const { subscription, payment } = summary;

  if (subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd) {
    const ends = formatPlanDate(subscription.currentPeriodEnd, locale);
    if (ends) return { key: "home.plan.ends", params: { date: ends } };
  }

  const next = payment?.nextBillingAt ?? subscription.currentPeriodEnd ?? null;
  const renews = next ? formatPlanDate(next, locale) : null;
  if (renews) return { key: "home.plan.renews", params: { date: renews } };

  return { key: "home.plan.noPayment" };
}

/** The plan's own name as the server sends it, or that it is loading or could not be loaded. */
export function resolvePlanName(summary: WorkspaceBillingSummary | null, status: string): Message {
  const name = summary?.subscription.planName ?? summary?.subscription.planKey ?? null;
  if (name) return { text: name };
  return { key: status === "loading" || status === "idle" ? "common.loading" : "common.unavailable" };
}
