import type { MessageKey } from "@/src/i18n/keys";
import type { AttentionItem } from "@/src/lib/workspace-attention";

/**
 * The Sales Operator overview, which the console already fetched and threw away.
 *
 * `GET /api/v1/workspaces/{id}/sales-operator/overview` has been called on every
 * channel reload for as long as the provider has existed, and its response was
 * discarded — so Home showed "—" for a waiting count the server was already
 * returning, and an empty attention list while the server was reporting failed
 * replies and pending approvals.
 *
 * Only the fields the server audit confirms are read here
 * (docs/api-audit/existing-unexposed.md in the server repo). Everything is
 * parsed defensively: this response is large, partly legacy, and returns
 * SALES_OPERATOR_NOT_INSTALLED for a workspace that never installed the agent,
 * which is an ordinary state and not an error.
 */

export type OverviewAttentionType =
  | "PENDING_APPROVAL"
  | "HANDOFF_REQUESTED"
  | "FAILED_REPLY"
  | "OVERDUE_FOLLOWUP";

export type SalesOperatorOverview = {
  /** Conversations a person still has to answer. */
  waitingForManager: number;
  conversationsTotal: number | null;
  attention: {
    total: number;
    items: {
      type: OverviewAttentionType;
      severity: "warning" | "critical";
      entityId: string;
      explanation: string;
      recommendedAction: string;
      createdAt: string | null;
    }[];
  };
};

const ATTENTION_TYPES: OverviewAttentionType[] = [
  "PENDING_APPROVAL",
  "HANDOFF_REQUESTED",
  "FAILED_REPLY",
  "OVERDUE_FOLLOWUP",
];

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const asCount = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;

const asText = (value: unknown, max = 300): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

export function parseSalesOperatorOverview(raw: unknown): SalesOperatorOverview | null {
  const root = asRecord(raw);
  if (!root) return null;

  const operational = asRecord(root.operational);
  const conversations = asRecord(operational?.conversations);
  const attention = asRecord(operational?.attention) ?? asRecord(root.needsAttention);

  const rawItems = Array.isArray(attention?.items) ? attention.items : [];
  const items: SalesOperatorOverview["attention"]["items"] = [];
  for (const entry of rawItems) {
    const item = asRecord(entry);
    if (!item) continue;
    const type = ATTENTION_TYPES.find((candidate) => candidate === item.type);
    const explanation = asText(item.explanation);
    if (!type || !explanation) continue;
    items.push({
      type,
      severity: item.severity === "critical" ? "critical" : "warning",
      entityId: asText(item.entityId, 64) ?? `${type}-${items.length}`,
      explanation,
      recommendedAction: asText(item.recommendedAction) ?? "",
      createdAt: asText(item.createdAt, 40),
    });
  }

  return {
    waitingForManager: asCount(conversations?.waitingForManager) ?? 0,
    conversationsTotal: asCount(conversations?.total),
    attention: { total: asCount(attention?.total) ?? items.length, items },
  };
}

/** Title per attention type. The server sends an explanation, not a headline. */
const TITLES: Record<OverviewAttentionType, MessageKey> = {
  PENDING_APPROVAL: "attention.overview.PENDING_APPROVAL",
  HANDOFF_REQUESTED: "attention.overview.HANDOFF_REQUESTED",
  FAILED_REPLY: "attention.overview.FAILED_REPLY",
  OVERDUE_FOLLOWUP: "attention.overview.OVERDUE_FOLLOWUP",
};

/**
 * Overview attention items in the console's own shape.
 *
 * `conversationsAvailable` says whether the Conversations screen exists in this
 * build. When it does not, the item is still shown — it is real and worth
 * knowing — but without a button, because the only honest destination for it
 * has not been built.
 */
export function overviewAttentionItems(
  overview: SalesOperatorOverview | null,
  options: { conversationsAvailable: boolean },
): AttentionItem[] {
  if (!overview) return [];

  return overview.attention.items.map((item) => {
    // A failed reply is a channel problem, and Channels exists today.
    const toChannels = item.type === "FAILED_REPLY";
    const href = toChannels
      ? "/sales-operator/channels"
      : options.conversationsAvailable
        ? "/sales-operator/conversations"
        : null;

    return {
      id: `overview-${item.type}-${item.entityId}`,
      kind: "fault" as const,
      tone: item.severity === "critical" ? ("critical" as const) : ("warning" as const),
      title: { key: TITLES[item.type] },
      // The server's own sentence about this one conversation, shown as it was written.
      description: { text: item.explanation },
      actionLabel: toChannels ? "attention.action.openChannel" : "attention.action.review",
      href,
    };
  });
}
