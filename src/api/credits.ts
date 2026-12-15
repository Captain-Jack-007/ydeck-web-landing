import { apiRequest } from "@/src/api/client";
import type { MessageKey } from "@/src/i18n/keys";

/**
 * Credits, read-only.
 *
 * Shapes follow docs/server-contract/frontend-types.ts, "credits". There are no
 * write routes: top-up packs are listed, and the YDeck team adds a bought one.
 *
 * While the server runs in `audit` mode nothing is charged. The balance is 0,
 * the ledger is empty, and usage is what would have been charged, marked
 * `basis: "would_be"`. That distinction has to reach the screen: showing a
 * would-be figure as a charge would tell an owner they had been billed.
 */

export type CreditsMode = "off" | "audit" | "enforce";

export type CreditWarning = {
  type: "exhausted" | "low_5" | "forecast_3_days" | "low_20" | string;
  severity: "info" | "urgent" | "critical" | string;
  messageKey: string;
};

/** Viewers receive only the first five fields. */
export type CreditsOverview = {
  balance: number;
  /** The current period's plan allowance. */
  allowance: number;
  billingPeriodEnd: string | null;
  warning: CreditWarning | null;
  mode: CreditsMode;
  /** Held for model calls in progress. */
  reserved?: number;
  buckets?: { kind: "plan" | "topup" | "promo" | string; granted: number; remaining: number; expiresAt: string }[];
  /** null when nothing was spent in the last 7 days. */
  forecastDaysLeft?: number | null;
  /**
   * NOT SENT YET. Asked of the server in
   * docs/server-contract/WEB_REQUIREMENT_AGENT_SETUP.md: true when the signed-in
   * person is YDeck staff. Absent means not staff.
   */
  viewerIsInternal?: boolean;
};

export type CreditUsageGroupBy = "day" | "purpose" | "channel";

export type CreditUsage = {
  from: string;
  to: string;
  groupBy: CreditUsageGroupBy;
  timezone: string;
  /** `would_be`: audit mode, nothing was charged. `charged`: enforce. */
  basis: "charged" | "would_be";
  series: { key: string; credits: number; count: number }[];
  totals: { credits: number; count: number; byPurpose: Record<string, { credits: number; count: number }> };
};

export type CreditLedgerItem = {
  id: string;
  type: "grant_plan" | "purchase" | "consume" | "refund" | "expire" | "adjust" | string;
  /** Positive for credits in, negative for spend. */
  amount: number;
  purpose: string | null;
  reason: string | null;
  balanceAfter: number;
  createdAt: string;
};

export type CreditPrice = {
  purpose: string;
  product: string;
  credits: number;
  /** Charged instead of `credits` for an unusually long reply. */
  heavyCredits: number | null;
  heavyInputTokenThreshold: number | null;
  /**
   * Set when the action is charged by the text it reads and writes: one credit
   * per this many weighted tokens. `credits` is then the typical charge.
   */
  tokensPerCredit?: number | null;
  version: number;
  effectiveFrom: string;
};

const basePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/credits`;

export function getCreditsOverview(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<CreditsOverview>(basePath(workspaceId), { signal });
}

export function getCreditPrices(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<{ prices: CreditPrice[] }>(`${basePath(workspaceId)}/prices`, { signal })
    .then((response) => response.prices ?? []);
}

export type CreditTopUpPack = { id: string; credits: number; priceMinor: number; currency: string; validDays: number };

/**
 * Top-up packs the workspace can add. `available` is false when its plan has no
 * top-ups. There is no checkout yet (`purchaseMode: "contact"`): the YDeck team
 * adds a bought pack. A server without this route reads as no packs.
 */
export function getCreditPacks(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<{ available: boolean; purchaseMode: "contact" | string; packs: CreditTopUpPack[] }>(`${basePath(workspaceId)}/packs`, { signal });
}

/** Packs to show: none when the plan has no top-ups, smallest first. */
export function visiblePacks(response: { available: boolean; packs: CreditTopUpPack[] } | null): CreditTopUpPack[] {
  if (!response?.available) return [];
  return [...(response.packs ?? [])].filter((pack) => pack.credits > 0).sort((a, b) => a.credits - b.credits);
}

/** Defaults to the last 30 days. Needs `credits.usage.read`: a viewer gets 403. */
export function getCreditUsage(
  workspaceId: string,
  query: { groupBy?: CreditUsageGroupBy; timezone?: string } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  if (query.groupBy) params.set("groupBy", query.groupBy);
  if (query.timezone) params.set("timezone", query.timezone);
  const encoded = params.toString();
  return apiRequest<CreditUsage>(`${basePath(workspaceId)}/usage${encoded ? `?${encoded}` : ""}`, { signal });
}

/** Newest first. Empty in audit mode. Needs `credits.usage.read`. */
export function getCreditLedger(workspaceId: string, query: { cursor?: string; limit?: number } = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit) params.set("limit", String(query.limit));
  const encoded = params.toString();
  return apiRequest<{ items: CreditLedgerItem[]; page: { hasMore: boolean; nextCursor: string | null } }>(
    `${basePath(workspaceId)}/ledger${encoded ? `?${encoded}` : ""}`,
    { signal },
  );
}

/* --- Who sees the panel ------------------------------------------------------ */

/**
 * Whether the credits panel is shown to this person.
 *
 *   enforce  customers are being charged, so everyone who can read credits sees it
 *   audit    credits are measured, not charged: YDeck staff only, never a
 *            workspace owner, who would read would-be figures as a bill
 *   off      nobody
 *
 * "Staff" is the server's word, never the console's: it comes from
 * `viewerIsInternal` on the response and from nothing else. A workspace role
 * says nothing about it, since every customer workspace has an owner. Until the
 * server sends that field the answer in audit mode is no, for everyone.
 */
export function creditsPanelVisible(overview: Pick<CreditsOverview, "mode" | "viewerIsInternal"> | null): boolean {
  if (!overview) return false;
  if (overview.mode === "enforce") return true;
  if (overview.mode === "audit") return overview.viewerIsInternal === true;
  return false;
}

/* --- Presentation ----------------------------------------------------------- */

const PURPOSES = ["agent_reply", "agent_draft", "lead_analysis", "test_chat", "operator_talk", "daily_report", "knowledge_extraction", "knowledge_interview"];

/** Purposes priced for each part read rather than once per action. */
export const PER_PART_PURPOSES = ["knowledge_extraction"];
const LEDGER_TYPES = ["grant_plan", "purchase", "consume", "refund", "expire", "adjust"];
const WARNINGS = ["exhausted", "low_5", "low_20", "forecast_3_days"];

/** What credits were spent on. A purpose the console has no word for is filed under "Other". */
export function creditPurposeKey(purpose: string | null): MessageKey {
  return purpose && PURPOSES.includes(purpose) ? (`credits.purpose.${purpose}` as MessageKey) : "credits.purpose.other";
}

export function ledgerEntryKey(item: Pick<CreditLedgerItem, "type" | "purpose">): MessageKey {
  if (item.type === "consume" && item.purpose) return creditPurposeKey(item.purpose);
  return LEDGER_TYPES.includes(item.type) ? (`credits.ledger.${item.type}` as MessageKey) : "credits.purpose.other";
}

/** Usage by purpose, largest first, without the purposes nothing was spent on. */
export function usageByPurpose(usage: CreditUsage | null): { purpose: string; credits: number; count: number }[] {
  if (!usage) return [];
  return Object.entries(usage.totals.byPurpose ?? {})
    .map(([purpose, value]) => ({ purpose, credits: value.credits, count: value.count }))
    .filter((row) => row.credits > 0 || row.count > 0)
    .sort((a, b) => b.credits - a.credits || b.count - a.count);
}

/** The owner-facing sentence for a low-balance warning. */
export function creditWarningKey(warning: CreditWarning | null): MessageKey | null {
  if (!warning) return null;
  return WARNINGS.includes(warning.type) ? (`credits.warning.${warning.type}` as MessageKey) : "credits.warning.other";
}

/* --- Pricing and meters ----------------------------------------------------- */

/**
 * What an action costs, for the "What uses credits" list. Free actions (drafts,
 * test messages, lead analysis) are left out: the list answers what spends
 * credits. Largest first.
 */
export function chargedPrices(prices: CreditPrice[]): CreditPrice[] {
  return prices
    .filter((price) => price.credits > 0 && price.purpose !== "daily_report")
    .sort((a, b) => b.credits - a.credits || a.purpose.localeCompare(b.purpose));
}

/**
 * Credits used this period against the plan allowance, for a meter. Only real
 * figures: null unless credits are charged (`enforce`) and the plan grants an
 * allowance. Used is the allowance less what is left of it, never below 0.
 */
export function creditsMeter(overview: Pick<CreditsOverview, "mode" | "allowance" | "balance"> | null): { used: number; limit: number } | null {
  if (!overview || overview.mode !== "enforce" || overview.allowance <= 0) return null;
  return { used: Math.max(0, overview.allowance - Math.max(0, overview.balance)), limit: overview.allowance };
}
