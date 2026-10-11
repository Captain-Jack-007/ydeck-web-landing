import { apiRequest } from "@/src/api/client";

/**
 * Credits, read-only.
 *
 * Shapes follow docs/server-contract/frontend-types.ts, "credits". There are no
 * write routes yet: no top-ups and no settings.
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

const PURPOSE_LABEL: Record<string, string> = {
  agent_reply: "Replies to customers",
  agent_draft: "Drafts for review",
  lead_analysis: "Lead analysis",
  test_chat: "Test messages",
  operator_talk: "Questions to Sales Operator",
  daily_report: "Daily reports",
};

/** A readable name for what credits were spent on. Unknown purposes keep their own words. */
export function creditPurposeLabel(purpose: string | null): string {
  if (!purpose) return "Other";
  if (PURPOSE_LABEL[purpose]) return PURPOSE_LABEL[purpose];
  const words = purpose.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const LEDGER_LABEL: Record<string, string> = {
  grant_plan: "Plan allowance",
  purchase: "Top-up",
  consume: "Used",
  refund: "Refund",
  expire: "Expired",
  adjust: "Adjustment",
};

export function ledgerEntryLabel(item: Pick<CreditLedgerItem, "type" | "purpose">): string {
  if (item.type === "consume" && item.purpose) return creditPurposeLabel(item.purpose);
  return LEDGER_LABEL[item.type] ?? creditPurposeLabel(item.type);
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
export function creditWarningText(warning: CreditWarning | null): string | null {
  if (!warning) return null;
  switch (warning.type) {
    case "exhausted": return "Credits have run out. Sales Agent has stopped replying.";
    case "low_5": return "Less than 5% of this period's credits are left.";
    case "low_20": return "Less than 20% of this period's credits are left.";
    case "forecast_3_days": return "At the current rate, credits run out within 3 days.";
    default: return "Credits are running low.";
  }
}
