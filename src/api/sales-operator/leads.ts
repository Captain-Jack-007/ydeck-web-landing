import { apiRequest } from "@/src/api/client";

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
  /** Entered by a person; the agent never sets these. */
  value: { amount: number; currency: string } | null;
  interest: string | null;
  city: string | null;
};

export type LeadListQuery = {
  status?: string;
  provider?: string;
  managerId?: string;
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
 * Returned as a URL rather than fetched: the browser downloads it directly, so
 * the byte-order mark the server writes survives and Excel opens Cyrillic
 * correctly.
 */
export function leadsExportUrl(workspaceId: string, query: Omit<LeadListQuery, "cursor" | "limit"> = {}) {
  return `${basePath(workspaceId)}/export.csv${queryString(query)}`;
}

/* --- Presentation ----------------------------------------------------------- */

/** Money as the console shows it: "52 800 000 UZS", or a dash when unset. */
export function formatLeadValue(value: { amount: number; currency: string } | null): string {
  if (!value || !Number.isFinite(value.amount)) return "—";
  return `${value.amount.toLocaleString("en-US").replaceAll(",", " ")} ${value.currency}`;
}

/**
 * A readable label for a status.
 *
 * The console's five-stage grouping (New / Qualified / Negotiating / Won /
 * Lost) is still awaiting product approval — Q4 in the server's
 * open-questions.md — so the server's own status is shown as-is rather than
 * rolled up under a mapping nobody has signed off.
 */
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

/** The mock shows fit as five dots; the server scores 0–100. */
export function fitDots(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil(score / 20)));
}
