import { apiRequest } from "@/src/api/client";
import type { MessageKey } from "@/src/i18n/keys";
import { INTL_LOCALE, type Locale } from "@/src/i18n/locales";
import type { Message } from "@/src/i18n/translate";

/**
 * The Sales Operator activity log.
 *
 * Verified against the running seed: 57 events across 15 action codes. An item
 * is `{id, action, targetType, targetId, actorUserId, at, meta}` and the server
 * pages it with a cursor.
 */

export type ActivityEvent = {
  id: string;
  /** A dotted action code, e.g. sales_operator.knowledge.approved. */
  action: string;
  targetType: string | null;
  targetId: string | null;
  /** Set when a person did it; absent when the agent or the system did. */
  actorUserId: string | null;
  at: string;
  meta: Record<string, unknown>;
};

export type ActivityQuery = {
  action?: string;
  conversationId?: string;
  leadId?: string;
  customerId?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
};

const basePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/activity`;

function queryString(query: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export function listActivity(workspaceId: string, query: ActivityQuery = {}, signal?: AbortSignal) {
  return apiRequest<{ activity: ActivityEvent[]; page: { hasMore: boolean; nextCursor: string | null } }>(
    `${basePath(workspaceId)}${queryString(query)}`,
    { signal },
  );
}

/* --- Presentation ----------------------------------------------------------- */

export type ActorKind = "agent" | "person" | "system";

/**
 * Who did it.
 *
 * `actorUserId` is the reliable signal for a person — it is set on exactly the
 * actions a user performs and on nothing else. The rest is split by what the
 * action describes: the agent acting, or an event that simply happened.
 * A customer's inbound message is the system's, not the agent's: nobody in the
 * workspace did it.
 */
const AGENT_ACTIONS = new Set([
  "sales_agent.attention_raised",
  "sales_agent.suggestion_created",
  "sales_agent.lead_created",
  "sales_operator.automated_message.sent",
]);

export function actorKind(event: ActivityEvent): ActorKind {
  if (event.actorUserId) return "person";
  if (AGENT_ACTIONS.has(event.action)) return "agent";
  return "system";
}

/**
 * Plain-language text for an action code.
 *
 * Every code the seed produces is listed. The fallback humanises an unknown
 * code rather than printing it: a new server action must not surface a dotted
 * identifier in the UI, but it must still be readable.
 */
const LABELLED = new Set([
  "sales_agent.started",
  "sales_agent.attention_raised",
  "sales_agent.customer_message_received",
  "sales_agent.lead_created",
  "sales_agent.suggestion_created",
  "sales_operator.automated_message.sent",
  "sales_operator.manager_message.sent",
  "sales_operator.manager_message.queued",
  "sales_operator.handoff.taken_over",
  "sales_operator.conversation.close",
  "sales_operator.conversation.reopen",
  "sales_operator.conversation.block",
  "sales_operator.lead.updated",
  "sales_operator.leads.exported",
  "sales_operator.knowledge.created",
  "sales_operator.knowledge.approved",
  "sales_operator.knowledge.deleted",
  "sales_operator.configuration.updated",
  "sales_operator.channel.settings_updated",
  "sales_agent.preview_run",
]);

export function activityLabel(event: ActivityEvent): Message {
  if (LABELLED.has(event.action)) return { key: `activity.label.${event.action}` as MessageKey };
  // Last segment, humanised: "sales_operator.widget.frobnicated" -> "Frobnicated".
  // English whatever the language: a code the console has no words for yet.
  const tail = event.action.split(".").pop() ?? event.action;
  const words = tail.replaceAll("_", " ").trim();
  return { text: words.charAt(0).toUpperCase() + words.slice(1) };
}

/**
 * A short second line.
 *
 * Only keys known to be safe are read from `meta`: it carries ids and
 * correlation values that must not reach the screen.
 */
export function activityDetail(event: ActivityEvent): string | null {
  const meta = event.meta ?? {};
  const pick = (key: string) => (typeof meta[key] === "string" ? (meta[key] as string) : null);

  const title = pick("title") ?? pick("name");
  if (title) return title;

  const provider = pick("provider");
  if (provider) return provider.charAt(0).toUpperCase() + provider.slice(1);

  const reason = pick("reasonCode") ?? pick("reason");
  if (reason) return reason.replaceAll("_", " ");

  const status = pick("status") ?? pick("toStatus");
  if (status) return status.replaceAll("_", " ");

  return null;
}

/** Day heading, e.g. "Today" or "2 Oct 2026", in the console's language. */
export function dayLabel(iso: string, now = new Date(), locale: Locale = "en"): Message {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { key: "date.unknown" };
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return { key: "date.today" };
  if (sameDay(date, yesterday)) return { key: "date.yesterday" };
  return { text: new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" }).format(date) };
}

/** The local calendar day an event falls on, which is what events are grouped by. */
function dayKey(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "unknown" : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function timeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Events grouped into days, newest first, preserving server order within a day. */
export function groupByDay(events: ActivityEvent[], now = new Date(), locale: Locale = "en") {
  const days: { day: string; label: Message; events: ActivityEvent[] }[] = [];
  for (const event of events) {
    const day = dayKey(event.at);
    const last = days[days.length - 1];
    if (last && last.day === day) last.events.push(event);
    else days.push({ day, label: dayLabel(event.at, now, locale), events: [event] });
  }
  return days;
}
