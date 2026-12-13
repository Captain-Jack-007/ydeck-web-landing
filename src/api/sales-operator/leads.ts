import { apiDownload, apiRequest, saveDownloadedFile } from "@/src/api/client";
import type { MessageKey } from "@/src/i18n/keys";

/**
 * Sales Operator leads.
 *
 * Verified against the running server. A row now carries `customer`, `value`,
 * `interest` and `city` — the server built them on request, so the extra
 * conversations fetch the console used to make for names is gone.
 *
 * `value`, `interest` and `city` are null until a person enters them: the agent
 * never fills them, so those columns are empty on a fresh workspace by design,
 * not by failure.
 *
 * `stage` and the `stage` filter are still not built — they wait on the Q4
 * mapping — so the console shows the server's own statuses.
 */

/** The eleven statuses the server actually stores. */
export const LEAD_STATUSES = [
  "new", "engaged", "qualifying", "qualified", "handed_off", "appointment_booked",
  "negotiation", "converted", "lost", "spam", "blocked",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Who last set a field: the agent reading the chat, or a person. */
export type SetBy = "agent" | "person" | null;

/**
 * The agent's fixed next-action lines. It writes one of these three and nothing
 * else — no language model is involved — so the console can translate them.
 */
export type LeadNextActionCode =
  | "customer_asked_for_person"
  | "customer_complained"
  | "answer_customer_question";

export type SalesLead = {
  id: string;
  conversationId: string;
  customerIdentityId: string;
  customerProfileId: string | null;
  provider: string;
  connectionId: string;
  status: LeadStatus | string;
  priority: "low" | "normal" | "high" | "urgent" | string;
  nextAction: string | null;
  /** 0–100 fit score. */
  score: number;
  scoreExplanations: { reason: string; delta: number; at: string }[];
  assignedManagerId: string | null;
  qualifiedAt: string | null;
  convertedAt: string | null;
  lostAt: string | null;
  /** Set when a person, not the agent, chose the status. */
  statusSetByUserId: string | null;
  statusSetAt: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  /** Present only when the agent collected qualification answers. */
  fields?: Record<string, string | number | boolean | null>;
  /** On every row, for every sort. */
  customer: { displayName: string | null; username: string | null } | null;
  /** The owner, with a name — no more resolving ids in the client. */
  assignee: { id: string; displayName: string | null } | null;

  /**
   * Filled by a person, or by the agent from what the customer literally wrote.
   * `…SetBy` says which, and that distinction has to reach the screen: the
   * agent's value is its reading of a chat, not a confirmed fact.
   */
  value: { amount: number; currency: string } | null;
  interest: string | null;
  city: string | null;
  valueSetBy: SetBy;
  interestSetBy: SetBy;
  citySetBy: SetBy;

  /** One line for the salesperson. */
  nextActionCode: LeadNextActionCode | null;
  nextActionSetBy: SetBy;
  nextActionSetByUserId: string | null;
  nextActionSetAt: string | null;

  /**
   * Why the lead was lost, when the agent marked it from the customer's own
   * words: `bought_elsewhere`, `no_longer_needed` or `not_stated`. null for a
   * stage a person chose.
   */
  lostReason?: string | null;
  lostReasonSetBy?: SetBy;
  /** Set by the agent. `ready_to_buy`: the customer said they will order. */
  tags?: string[];

  /** The conversation's last message — "untouched since". */
  lastActivityAt: string | null;
  /** Set only while the conversation is waiting for a person. */
  waitingSince: string | null;
};

export type LeadListQuery = {
  /** Start of a word in the customer's name or username; two characters or more. */
  q?: string;
  /** "me", "none", or a member id. */
  managerId?: string;
  status?: string;
  provider?: string;
  customerId?: string;
  needsAttention?: boolean;
  cursor?: string;
  limit?: number;
};

const basePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/leads`;

function queryString(query: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export function listLeads(workspaceId: string, query: LeadListQuery = {}, signal?: AbortSignal) {
  return apiRequest<{ leads: SalesLead[]; page: { hasMore: boolean; nextCursor: string | null } }>(
    `${basePath(workspaceId)}${queryString(query)}`,
    { signal },
  );
}

/** Detail carries the customer, qualification answers and follow-ups the list omits. */
export function getLead(workspaceId: string, leadId: string, signal?: AbortSignal) {
  return apiRequest<{
    lead: SalesLead;
    customer: { id: string; displayName: string | null; organization: string | null; interests: string[] } | null;
    qualification: Record<string, unknown> | null;
    conversation: Record<string, unknown> | null;
    followUps: unknown[];
    activity: unknown[];
  }>(`${basePath(workspaceId)}/${encodeURIComponent(leadId)}`, { signal });
}

/**
 * Update a lead.
 *
 * The route accepts status, assignedManagerId, priority and nextAction only —
 * there is no `value` and no `notes` field, so the console cannot offer those.
 * `expectedRevision` is always sent: without it two edits race and the later
 * one silently wins.
 */
export function updateLead(
  workspaceId: string,
  leadId: string,
  input: {
    status?: LeadStatus | string;
    assignedManagerId?: string | null;
    priority?: string;
    nextAction?: string | null;
    /** ISO 4217 in capitals. Send null to clear. */
    value?: { amount: number; currency: string } | null;
    interest?: string | null;
    city?: string | null;
    expectedRevision: number;
    /** Sending null hands the field back to the agent. */
  },
) {
  return apiRequest<SalesLead>(`${basePath(workspaceId)}/${encodeURIComponent(leadId)}`, {
    method: "PATCH",
    body: input,
  });
}

/**
 * The CSV export URL. Owners and admins only — members and viewers get 403, so
 * the control is hidden for them rather than shown and refused.
 *
 * Fetched with the bearer token (the route does not accept cookies) and read
 * as raw bytes, so the byte-order mark the server writes survives and Excel
 * opens Cyrillic correctly.
 */
export function leadsExportUrl(workspaceId: string, query: Omit<LeadListQuery, "cursor" | "limit"> = {}) {
  return `${basePath(workspaceId)}/export.csv${queryString(query)}`;
}

export async function downloadLeadsExport(workspaceId: string, query: Omit<LeadListQuery, "cursor" | "limit"> = {}) {
  const { blob, filename } = await apiDownload(leadsExportUrl(workspaceId, query));
  saveDownloadedFile(blob, filename ?? "leads.csv");
}

/* --- Presentation ----------------------------------------------------------- */

/**
 * Money with its own currency code.
 *
 * The code is never assumed: most workspaces are UZS, but the field holds any
 * ISO 4217 value and a hard-coded suffix would mislabel the rest.
 */
export function formatLeadValue(value: { amount: number; currency: string } | null): string {
  if (!value || !Number.isFinite(value.amount)) return "—";
  return `${value.amount.toLocaleString("en-US").replaceAll(",", " ")} ${value.currency}`;
}

/**
 * The agent's next-action line, as a dictionary key.
 *
 * null when the line is the server's own text and has to be shown as it is: a
 * person wrote it, or it is `answer_customer_question`, which quotes the
 * customer's own question, and replacing it would discard the only part that
 * matters.
 */
export function nextActionKey(lead: Pick<SalesLead, "nextAction" | "nextActionCode" | "nextActionSetBy">): MessageKey | null {
  if (!lead.nextAction || lead.nextActionSetBy !== "agent") return null;
  if (lead.nextActionCode === "customer_asked_for_person") return "leads.next.asked_for_person";
  if (lead.nextActionCode === "customer_complained") return "leads.next.complained";
  return null;
}

/**
 * The dictionary key for a status, or null for one the console does not know.
 *
 * The console's five-stage grouping (New / Qualified / Negotiating / Won /
 * Lost) is still awaiting product approval — Q4 in the server's
 * open-questions.md — so the server's own status is shown as-is rather than
 * rolled up under a mapping nobody has signed off.
 */
export function leadStatusKey(status: string): MessageKey | null {
  return (LEAD_STATUSES as readonly string[]).includes(status) ? (`leads.status.${status}` as MessageKey) : null;
}

/** A readable label for a status the dictionary has no entry for: its own words. */
export function leadStatusLabel(status: string): string {
  const words = status.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function leadStatusTone(status: string): "ok" | "warn" | "crit" | "info" | "idle" {
  if (status === "converted") return "ok";
  if (status === "qualified" || status === "appointment_booked") return "ok";
  if (status === "negotiation" || status === "handed_off") return "warn";
  if (status === "lost" || status === "spam" || status === "blocked") return "crit";
  return "idle";
}

/** The customer said they will order. The agent sets the tag; a person does not. */
export function isReadyToBuy(lead: { tags?: string[] | null }): boolean {
  return Boolean(lead.tags?.includes("ready_to_buy"));
}

/**
 * Why a lead was lost, as a dictionary key. null when there is nothing worth
 * showing: no reason, one the agent could not tell from what the customer
 * wrote, or a reason on a lead that is no longer lost.
 */
export function lostReasonKey(lead: { status?: string; lostReason?: string | null }): MessageKey | null {
  if (lead.status !== "lost") return null;
  if (lead.lostReason === "bought_elsewhere") return "leads.lost.bought_elsewhere";
  if (lead.lostReason === "no_longer_needed") return "leads.lost.no_longer_needed";
  return null;
}

/** The mock shows fit as five dots; the server scores 0–100. */
export function fitDots(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil(score / 20)));
}

/**
 * Stages a lead does not leave. The server refuses any move out of them
 * (LEAD_TRANSITION_INVALID), so the console does not offer one.
 */
export const CLOSED_LEAD_STATUSES: ReadonlySet<string> = new Set(["converted", "lost", "spam", "blocked"]);

export function isClosedLead(lead: Pick<SalesLead, "status">): boolean {
  return CLOSED_LEAD_STATUSES.has(lead.status);
}

/**
 * The message for a refused lead write. A 409 is not always a revision
 * conflict: a closed lead refuses a stage change for good, and saying "someone
 * changed this" would send the person to reload for nothing.
 */
export function leadWriteErrorKey(error: { status: number; code: string }, action: "stage" | "edit"): MessageKey | null {
  if (error.code === "LEAD_TRANSITION_INVALID") return "leads.stage.closed";
  if (error.status === 409) return "leads.conflict";
  if (error.status === 403) return action === "stage" ? "leads.noPermission.stage" : "leads.noPermission.edit";
  return null;
}
