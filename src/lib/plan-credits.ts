import type { MessageKey, PluralKey } from "@/src/i18n/keys";

/**
 * What a plan card says about a plan. YDeck charges for what agents do, from a
 * monthly allowance of credits, so a card names the credits, channels and
 * members a plan includes. The older slide and report limits the server still
 * sends (monthly_slides, pptx_export, report_intelligence, …) are left out: they
 * are not what a plan is sold on.
 *
 * Numbers come from the plan's limits only. A plan the server sends without a
 * credit allowance shows none, rather than an invented one.
 */
export type PlanLine = { key: MessageKey } | { plural: PluralKey; count: number };

/**
 * Credits are counted by the text each reply reads and writes, so a short reply
 * uses less than a long one. A typical reply uses about 1 credit, and a typical
 * customer conversation has about 6 replies. Plan cards turn credits into an
 * approximate number of customer conversations with that.
 */
export const CREDITS_PER_TYPICAL_CONVERSATION = 6;

/**
 * About how many typical customer conversations `credits` cover, rounded down
 * to two significant figures so the card never promises more than it holds.
 */
export function approxConversations(credits: number): number {
  const raw = Math.floor(credits / CREDITS_PER_TYPICAL_CONVERSATION);
  if (raw < 100) return raw;
  const step = 10 ** (Math.floor(Math.log10(raw)) - 1);
  return Math.floor(raw / step) * step;
}

const CONVERSATION_LINES: Record<string, PluralKey> = {
  sales_monthly_credits: "plans.line.customersMonthly",
  sales_trial_credits: "plans.line.customersTrial",
};

const LIMIT_LINES: { limit: string; key: PluralKey; unlimited: MessageKey }[] = [
  { limit: "sales_monthly_credits", key: "plans.line.monthlyCredits", unlimited: "plans.line.monthlyCreditsCustom" },
  { limit: "sales_trial_credits", key: "plans.line.trialCredits", unlimited: "plans.line.trialCreditsCustom" },
  { limit: "sales_channels", key: "plans.line.channels", unlimited: "plans.line.channelsUnlimited" },
  { limit: "team_members", key: "plans.line.members", unlimited: "plans.line.membersUnlimited" },
];

export function planLines(plan: { features?: Record<string, boolean> | null; limits?: Record<string, number | null> | null }): PlanLine[] {
  const limits = plan.limits ?? {};
  const lines: PlanLine[] = [];
  for (const entry of LIMIT_LINES) {
    if (!(entry.limit in limits)) continue;
    const value = limits[entry.limit];
    lines.push(value == null ? { key: entry.unlimited } : { plural: entry.key, count: value });
    // What the credits come to, in customers: an estimate from a typical conversation.
    const conversationLine = CONVERSATION_LINES[entry.limit];
    if (conversationLine && typeof value === "number" && approxConversations(value) > 0) {
      lines.push({ plural: conversationLine, count: approxConversations(value) });
    }
    // A trial pack lasts a set number of days from the first connected channel.
    if (entry.limit === "sales_trial_credits" && typeof limits.trial_days === "number") {
      lines.push({ plural: "plans.line.trialDays", count: limits.trial_days });
    }
  }
  // The credit plans limit neither channels nor members: say so rather than say nothing.
  if (!("sales_channels" in limits) && !("team_members" in limits)) lines.push({ key: "plans.line.allChannelsMembers" });
  if (plan.features?.credit_topups) lines.push({ key: "plans.line.topups" });
  if (plan.features?.credit_auto_topup) lines.push({ key: "plans.line.autoTopup" });
  // Every plan includes every agent; said once, last.
  lines.push({ key: "plans.line.allAgents" });
  return lines;
}

/** The plan's monthly credit allowance, or null when the server sends none. */
export function planMonthlyCredits(plan: { limits?: Record<string, number | null> | null }): number | null {
  const value = plan.limits?.sales_monthly_credits;
  return typeof value === "number" ? value : null;
}

/**
 * The monthly price a plan is listed at before online checkout exists for it
 * (`list_price_monthly_minor`, with `list_price_currency`, USD when absent).
 * null when the server sends none: the card then says nothing about a price.
 */
export function planListPrice(plan: { limits?: Record<string, number | null> | null; values?: Record<string, string | null> | null }): { amountMinor: number; currency: string } | null {
  const amountMinor = plan.limits?.list_price_monthly_minor;
  if (typeof amountMinor !== "number" || amountMinor < 0) return null;
  const currency = plan.values?.list_price_currency;
  return { amountMinor, currency: typeof currency === "string" && /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : "USD" };
}
