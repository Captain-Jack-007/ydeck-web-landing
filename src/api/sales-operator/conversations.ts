import { apiRequest } from "@/src/api/client";
import type { MessageKey } from "@/src/i18n/keys";

/**
 * Sales Operator conversations.
 *
 * Shapes follow docs/server-contract/frontend-types.ts, restricted to what the
 * routes return **today**: anything that file marks `NEW` is part of the
 * server's Phase 2 and is modelled as optional here, never relied on.
 *
 * In particular the console cannot yet use:
 *   - `q` search and the `assignee` filter (Phase 2.2)
 *   - the derived `state` filter (`needs_person` and friends) — the console
 *     reads `needsAttention` and `manualTakeoverActive` instead
 *   - per-user read state and `unreadForCaller` (Phase 2.5)
 *   - `escalation`, `replyWindow` and the agent trail (Phase 2.1, 2.8)
 *
 * `expectedRevision` is accepted today on take-over, hand back and close /
 * reopen / block (server Phase 1, docs/server-contract/web-impact.md §3), and
 * is optional, so sending it is safe either way.
 */

export type ConversationStatus =
  | "active" | "waiting_for_customer" | "waiting_for_manager" | "qualified"
  | "converted" | "closed" | "spam" | "blocked";

export type MessageActor = "customer" | "ai_agent" | "human_manager" | "system";
export type MessageKind = "text" | "internal_note" | "system_event" | "attachment";
export type MessageDirection = "inbound" | "outbound" | "internal";
export type DeliveryStatus =
  | "received" | "queued" | "sending" | "sent" | "delivered" | "read" | "failed" | "restricted";
export type SuggestionStatus = "pending" | "accepted" | "dismissed";
export type MessagePurpose =
  | "customer" | "agent_reply" | "agent_draft" | "holding_message" | "will_buy_check_in" | "follow_up"
  | "human" | "note" | "system";

export type CursorPageInfo = { hasMore: boolean; nextCursor: string | null };

export type SalesMessage = {
  id: string;
  direction: MessageDirection;
  actor: MessageActor;
  kind: MessageKind;
  text: string | null;
  attachments: Record<string, unknown>[];
  sentAt: string;
  deliveryStatus: DeliveryStatus;
  suggestionStatus: SuggestionStatus | null;
  safeErrorCode: string | null;
  /**
   * What the message is for. The console labels a message by this, never by
   * reading its text. A value added on the server later is treated as a plain
   * agent reply.
   */
  purpose?: MessagePurpose | string | null;
  /** Phase 2: who sent it, when the actor is a person. */
  author?: { type: MessageActor; user: { id: string; displayName: string | null } | null };
};

export type SalesConversation = {
  id: string;
  provider: string;
  connectionId: string;
  status: ConversationStatus;
  unreadCount: number;
  detectedIntent: string | null;
  priority: string;
  assignedManagerId: string | null;
  manualTakeoverActive: boolean;
  /** One to three sentences the agent wrote after reading the thread. */
  summary: string | null;
  /**
   * When the summary was written. The subdocument does not exist until the
   * agent has read the conversation once, so this is absent rather than null
   * on a conversation it has never analysed.
   */
  analysis?: { at: string | null };
  lastMessageAt: string | null;
  lastCustomerMessageAt: string | null;
  closedAt: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
};

export type ConversationListItem = SalesConversation & {
  customer: { displayName: string | null; username: string | null };
  channel: { provider: string; accountName: string | null; username: string | null };
  lead: { status: string; score: number } | null;
  /** `handoff_requested`: the agent flagged it (kept by the server for older clients). */
  mode: "human_takeover" | "handoff_requested" | "ai_active";
  /** Where the conversation stands, as the server derives it. */
  state?: "needs_person" | "agent_handling" | "taken_over" | "closed";
  /** This person's unread count; the shared `unreadCount` is everyone's. */
  unreadForCaller?: number;
  latestMessage: { text: string | null; kind: MessageKind; direction: MessageDirection | null; at: string } | null;
  /**
   * The server's broad flag: take-over, the agent's flag, an open handoff — and
   * any unread message. Too broad for the "Needs a person" pill; use
   * needsPerson() for that.
   */
  needsAttention: boolean;
};

/** Whether a reply can be delivered right now. */
export type ReplyWindow = {
  /** null for Telegram (no window) or when the customer has not written yet. */
  closesAt: string | null;
  isOpen: boolean;
  humanAgentClosesAt: string | null;
};

export type ConversationDetail = {
  conversation: SalesConversation & { unreadForCaller?: number };
  messages: SalesMessage[];
  messagesPage: CursorPageInfo;
  lead: SalesLead | null;
  handoff: Record<string, unknown> | null;
  pendingSuggestion: SalesMessage | null;
  channelAccount: {
    id: string;
    provider: string;
    accountName: string;
    username: string | null;
    status: string;
  } | null;
  escalation?: { reasonCode: string; reasonText: string; detectedAt: string } | null;
  replyWindow?: ReplyWindow;
};

export type SalesLead = {
  id: string;
  conversationId: string;
  status: string;
  priority: string;
  score: number;
  nextAction: string | null;
  fields: Record<string, string | number | boolean | null>;
  assignedManagerId: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  /** Set by the agent. `ready_to_buy`: the customer said they will order. */
  tags?: string[];
  /** Why the lead was lost, when the agent marked it from the customer's own words. */
  lostReason?: string | null;
  lostReasonSetBy?: "agent" | "person" | null;
  /** Phase 2 list rows. */
  customer?: { displayName: string | null; username: string | null };
};

/** Only the filters the route accepts today. */
export type ConversationListQuery = {
  state?: "needs_person" | "agent_handling" | "taken_over" | "closed";
  status?: ConversationStatus;
  needsAttention?: boolean;
  humanTakeover?: boolean;
  pendingSuggestion?: boolean;
  unread?: boolean;
  connectionId?: string;
  cursor?: string;
  limit?: number;
};

const basePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator`;

function queryString(query: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export function listConversations(workspaceId: string, query: ConversationListQuery = {}, signal?: AbortSignal) {
  return apiRequest<{ conversations: ConversationListItem[]; page: CursorPageInfo }>(
    `${basePath(workspaceId)}/conversations${queryString(query)}`,
    { signal },
  );
}

/**
 * `markRead=false`: without it the server clears the shared unread counter —
 * everyone's, Desktop users included — on every fetch, and the console polls
 * this. Reading is marked per person with markConversationRead instead.
 */
export function getConversation(workspaceId: string, conversationId: string, signal?: AbortSignal) {
  return apiRequest<ConversationDetail>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}?markRead=false`,
    { signal },
  );
}

export function listConversationMessages(
  workspaceId: string,
  conversationId: string,
  query: { cursor?: string; limit?: number } = {},
  signal?: AbortSignal,
) {
  return apiRequest<{ items: SalesMessage[]; page: CursorPageInfo }>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/messages${queryString(query)}`,
    { signal },
  );
}

/**
 * Send as the person who took the conversation over.
 *
 * `idempotencyKey` travels in the body here, not as a header — this API has no
 * generic idempotency middleware (docs/server-contract/routes.md, Idempotency).
 * One key per user action, reused on retry, so a double-click cannot send twice.
 */
export function sendManagerMessage(
  workspaceId: string,
  conversationId: string,
  input: { text: string; idempotencyKey: string },
) {
  return apiRequest<SalesMessage>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/messages`,
    { method: "POST", body: input },
  );
}

export function takeOverConversation(workspaceId: string, conversationId: string, expectedRevision?: number) {
  return apiRequest<Record<string, unknown>>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/takeover`,
    { method: "POST", body: expectedRevision === undefined ? {} : { expectedRevision } },
  );
}

export function returnConversationToAgent(workspaceId: string, conversationId: string, expectedRevision?: number) {
  return apiRequest<Record<string, unknown>>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/return-to-agent`,
    { method: "POST", body: expectedRevision === undefined ? {} : { expectedRevision } },
  );
}

/**
 * `not-spam` returns a conversation the agent marked as spam to the inbox and
 * has the agent answer the customer's last message. The agent will not mark
 * that conversation as spam again.
 */
export function setConversationState(
  workspaceId: string,
  conversationId: string,
  action: "close" | "reopen" | "block" | "not-spam",
  expectedRevision?: number,
) {
  // The conversation itself, not wrapped: checked against the running server.
  return apiRequest<SalesConversation>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/${action}`,
    { method: "POST", body: expectedRevision === undefined ? {} : { expectedRevision } },
  );
}

/**
 * Mark a conversation read for the caller.
 *
 * Per-user, so it clears this person's unread count and nobody else's. Sent
 * when a conversation is opened; a failure is not surfaced, because an unread
 * badge that lingers is a smaller problem than an error over the thread
 * someone is trying to read.
 */
export function markConversationRead(
  workspaceId: string,
  conversationId: string,
  lastReadMessageId?: string,
) {
  return apiRequest<{ conversationId: string; unreadForCaller: number }>(
    `${basePath(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/read`,
    { method: "POST", body: lastReadMessageId ? { lastReadMessageId } : {} },
  );
}

/* --- Agent drafts ----------------------------------------------------------- */

export function approveSuggestion(workspaceId: string, suggestionId: string) {
  return apiRequest<SalesMessage>(
    `${basePath(workspaceId)}/suggestions/${encodeURIComponent(suggestionId)}/approve`,
    { method: "POST", body: {} },
  );
}

export function rejectSuggestion(workspaceId: string, suggestionId: string) {
  return apiRequest<SalesMessage>(
    `${basePath(workspaceId)}/suggestions/${encodeURIComponent(suggestionId)}/reject`,
    { method: "POST", body: {} },
  );
}

export function editAndSendSuggestion(
  workspaceId: string,
  suggestionId: string,
  input: { text: string; idempotencyKey: string },
) {
  return apiRequest<SalesMessage>(
    `${basePath(workspaceId)}/suggestions/${encodeURIComponent(suggestionId)}/edit-and-send`,
    { method: "POST", body: input },
  );
}

/* --- Presentation ----------------------------------------------------------- */

const INTENT_KEY: Record<string, MessageKey> = {
  purchase_statement: "conv.intent.purchase_statement",
  lost_statement: "conv.intent.lost_statement",
  other_statement: "conv.intent.other_statement",
  spam: "conv.intent.spam",
};

/**
 * What the customer's last message was, in the agent's reading.
 *
 * Only the intents the agent acts on are named. The rest are free text the
 * server may change, so they are not shown rather than shown raw.
 */
export function intentKey(intent: string | null | undefined): MessageKey | null {
  return (intent && INTENT_KEY[intent]) || null;
}

const PURPOSE_KEY: Record<string, MessageKey> = {
  holding_message: "conv.purpose.holding_message",
  will_buy_check_in: "conv.purpose.will_buy_check_in",
  follow_up: "conv.purpose.follow_up",
};

/**
 * The label for a message the agent sent that is not a reply it wrote for this
 * customer: the holding message is a template, a check-in and a follow-up are
 * sent on a timer. null for an ordinary reply, which is labelled by its author.
 */
export function automaticPurposeKey(message: Pick<SalesMessage, "actor" | "purpose">): MessageKey | null {
  if (message.actor !== "ai_agent" || !message.purpose) return null;
  return PURPOSE_KEY[message.purpose] ?? null;
}

/**
 * The agent flagged this conversation for a person (no approved answer, a
 * complaint, the customer asked for someone). Unlike `needsAttention`, an
 * unread message alone does not count.
 */
export function needsPerson(item: Pick<ConversationListItem, "state" | "mode">): boolean {
  if (item.state) return item.state === "needs_person";
  return item.mode === "handoff_requested";
}

/**
 * The messages that belong in the thread. An agent draft is stored as a
 * message too: a pending one is shown in the draft box, not as a bubble, and a
 * discarded one was never sent, so it is not shown at all.
 */
export function threadMessages(messages: SalesMessage[]): SalesMessage[] {
  return messages.filter((message) => message.suggestionStatus !== "pending" && message.suggestionStatus !== "dismissed");
}

/**
 * A conversation write the server refused by rule rather than for a stale
 * revision. All three are 409s, and the generic "someone changed this" text
 * would send the person to reload for nothing.
 */
export function conversationRuleErrorKey(code: string): MessageKey | null {
  if (code === "WINDOW_CLOSED") return "conv.notice.windowClosed";
  if (code === "HUMAN_HANDOFF_REQUIRED") return "conv.notice.handoffRequired";
  return null;
}
