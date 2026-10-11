import { apiRequest, YDeckApiError } from "@/src/api/client";

/**
 * Agent setup: readiness, the "how it behaves" settings and the test reply.
 *
 * Shapes follow docs/server-contract/frontend-types.ts, "agent setup". Reading
 * needs `knowledge.read`, which every role holds; saving and testing need
 * `knowledge.manage` (owners and admins).
 *
 * These settings live in the same document as the Sales configuration, so they
 * share its revision: a save through `PUT /configuration` moves the revision
 * this page holds, and the other way round.
 */

export type AgentSetupLanguage = "en" | "ru" | "uz-Latn" | "uz-Cyrl";
export type UzbekScript = "uz-Latn" | "uz-Cyrl";
export type TonePreset = "friendly" | "professional" | "short";
export type ReplyLanguage = "uz" | "ru" | "en";
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

/** `HH:MM`, 24-hour. Up to three intervals a day; an empty day is closed. */
export type BusinessHours = Record<Weekday, { from: string; to: string }[]>;

export type LanguageTexts = Record<AgentSetupLanguage, string>;

/** `automatic`: the Uzbek scripts the server filled in by transliteration. */
export type LocalizedTexts = LanguageTexts & { automatic: UzbekScript[] };

export type TemplateField = "greeting" | "disclosure" | "outOfHours";

export type AgentBehaviour = {
  /** `custom`: text with no preset. null only while the tone is the built-in default. */
  tonePreset: TonePreset | "custom" | null;
  customInstructions: string;
  customInstructionsMaxLength: number;
  replyLanguages: ReplyLanguage[];
  timezone: string | null;
  /** null until hours are entered per weekday; `hoursNote` then holds the old free text. */
  businessHours: BusinessHours | null;
  hoursNote: string;
  /** The hours text was changed outside this page after weekday hours were saved. */
  hoursChangedElsewhere: boolean;
  handoff: { complaintEscalation: boolean; maximumQuestionsBeforeHandoff: number };
  holdingMessage: {
    enabled: boolean;
    texts: LanguageTexts;
    automatic: UzbekScript[];
    /** Sent instead when the customer asked for a person. The only texts that may mention one. */
    personTexts: LanguageTexts;
    personAutomatic: UzbekScript[];
  };
  beforeFlagging: { askClarifyingQuestion: boolean; askForContact: boolean };
  willBuyCheckIn: { enabled: boolean; texts: LanguageTexts; automatic: UzbekScript[] };
  templates: Record<TemplateField, LocalizedTexts>;
  revision: number;
};

export type AgentBehaviourPatch = {
  tonePreset?: TonePreset | "custom" | null;
  customInstructions?: string;
  replyLanguages?: ReplyLanguage[];
  timezone?: string;
  businessHours?: BusinessHours;
  hoursNote?: string;
  handoff?: { complaintEscalation?: boolean; maximumQuestionsBeforeHandoff?: number };
  holdingMessage?: {
    enabled?: boolean;
    texts?: Partial<LanguageTexts>;
    personTexts?: Partial<LanguageTexts>;
  };
  beforeFlagging?: { askClarifyingQuestion?: boolean; askForContact?: boolean };
  willBuyCheckIn?: { enabled?: boolean; texts?: Partial<LanguageTexts> };
  templates?: Partial<Record<TemplateField, Partial<LanguageTexts>>>;
};

export type ReadinessKey =
  | "business_basics" | "source_processed" | "facts_reviewed" | "tone_set"
  | "holding_message_set" | "tested" | "channel_connected";

export type AgentReadiness = {
  /** The sum of the weights of the done items, 0–100. */
  score: number;
  items: {
    key: ReadinessKey | string;
    done: boolean;
    weight: number;
    action: string;
    detail?: Record<string, number | null>;
  }[];
};

export type AgentTestResponse = {
  reply: string | null;
  decision: "replied" | "escalated";
  /** The agent would flag the conversation for a person. */
  escalate: boolean;
  reasonCode: string | null;
  reasonText: string | null;
  language: string;
  intent: string;
  /** Approved facts the answer was written from. Best effort. */
  factsUsed: { id: string; text: string; category: string; sources: { id: string | null; name: string }[] }[];
  sourcesUsed: { id: string; name: string }[];
  testsRemainingToday: number;
};

const basePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/agent-setup`;

export function getAgentReadiness(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<AgentReadiness>(`${basePath(workspaceId)}/readiness`, { signal });
}

export function getAgentBehaviour(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<AgentBehaviour>(`${basePath(workspaceId)}/behaviour`, { signal });
}

/**
 * Save some of the behaviour settings. Send only what changed.
 *
 * `expectedRevision` is always sent: without it a save from a stale page
 * silently overwrites whatever somebody else changed in the meantime.
 */
export function updateAgentBehaviour(workspaceId: string, patch: AgentBehaviourPatch, expectedRevision: number) {
  return apiRequest<AgentBehaviour>(`${basePath(workspaceId)}/behaviour`, {
    method: "PATCH",
    body: { ...patch, expectedRevision },
  });
}

/** A dry run. The server never sends, queues or stores a message for it. */
export function testAgent(workspaceId: string, message: string) {
  return apiRequest<AgentTestResponse>(`${basePath(workspaceId)}/test`, {
    method: "POST",
    body: { message },
  });
}

/* --- Presentation ----------------------------------------------------------- */

export const LANGUAGES: { key: AgentSetupLanguage; label: string }[] = [
  { key: "en", label: "English" },
  { key: "ru", label: "Russian" },
  { key: "uz-Latn", label: "Uzbek (Latin)" },
  { key: "uz-Cyrl", label: "Uzbek (Cyrillic)" },
];

export const REPLY_LANGUAGES: { key: ReplyLanguage; label: string }[] = [
  { key: "uz", label: "Uzbek" },
  { key: "ru", label: "Russian" },
  { key: "en", label: "English" },
];

export const TONE_PRESETS: { key: TonePreset; label: string; hint: string }[] = [
  { key: "friendly", label: "Friendly", hint: "Warm and conversational" },
  { key: "professional", label: "Professional", hint: "Polite and precise" },
  { key: "short", label: "Short", hint: "Brief, straight to the answer" },
];

export const WEEKDAYS: { key: Weekday; label: string }[] = [
  { key: "mon", label: "Monday" }, { key: "tue", label: "Tuesday" }, { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" }, { key: "fri", label: "Friday" }, { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

export const MAX_INTERVALS_PER_DAY = 3;

export function emptyBusinessHours(): BusinessHours {
  return { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
}

/**
 * Why these hours cannot be saved, or null when they can.
 *
 * The same rules the server applies, checked first so the person sees which day
 * is wrong instead of a generic 400.
 */
export function businessHoursIssue(hours: BusinessHours): string | null {
  for (const { key, label } of WEEKDAYS) {
    const slots = hours[key] ?? [];
    if (slots.length > MAX_INTERVALS_PER_DAY) return `${label} can have at most ${MAX_INTERVALS_PER_DAY} time ranges.`;
    for (let index = 0; index < slots.length; index += 1) {
      const slot = slots[index]!;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.from) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.to)) {
        return `Enter both times on ${label}.`;
      }
      if (slot.from >= slot.to) return `On ${label}, the opening time must be before the closing time.`;
      if (index > 0 && slots[index - 1]!.to > slot.from) return `On ${label}, the time ranges overlap or are out of order.`;
    }
  }
  return null;
}

/** What each readiness item means to the owner, and where it is fixed. */
export function readinessItemText(item: AgentReadiness["items"][number]): { title: string; text: string; href: string; action: string } {
  const detail = item.detail ?? {};
  switch (item.key) {
    case "business_basics":
      return { title: "Business basics", text: "Company name, reply languages and business hours.", href: "#business", action: "Fill in" };
    case "source_processed":
      return { title: "Teach the agent", text: "Add at least one answer or file the agent can read.", href: "#knowledge", action: "Add" };
    case "facts_reviewed": {
      const waiting = detail.waiting ?? 0;
      return {
        title: "Review what it learned",
        text: waiting ? `${waiting} waiting for your review.` : "Nothing left waiting for more than a week.",
        href: "#knowledge",
        action: "Review",
      };
    }
    case "tone_set":
      return { title: "Choose how it sounds", text: "Pick a tone or write your own instructions.", href: "#voice", action: "Choose" };
    case "holding_message_set":
      return { title: "Set the “we’ll get back to you” message", text: "Save the text customers see while the agent checks.", href: "#holding", action: "Set" };
    case "tested": {
      const sent = detail.sent ?? 0;
      const needed = detail.needed ?? 0;
      return {
        title: "Try the agent",
        text: needed ? `${Math.min(sent, needed)} of ${needed} test messages sent.` : "Send it a few test messages.",
        href: "#test",
        action: "Try",
      };
    }
    case "channel_connected":
      return { title: "Connect a channel", text: "The agent answers customers on a connected channel.", href: "/sales-operator/channels", action: "Connect" };
    default:
      return { title: item.key.replaceAll("_", " "), text: "", href: "#", action: "Open" };
  }
}

const PERSONA_FIELD: Record<string, string> = {
  texts: "The message",
  personTexts: "The message for a customer who asks for a person",
  greeting: "The greeting",
  disclosure: "The disclosure",
  outOfHours: "The out-of-hours message",
  outOfHoursResponse: "The out-of-hours message",
};

const LANGUAGE_LABEL = Object.fromEntries(LANGUAGES.map((language) => [language.key, language.label]));

/**
 * The sentences behind a `422 PERSONA_SETTING_INVALID`.
 *
 * The server names the field, the language and the rule that was broken; the
 * generic message alone would leave the owner guessing which of four texts to
 * change.
 */
export function personaIssueMessages(error: unknown): string[] {
  if (!(error instanceof YDeckApiError) || error.code !== "PERSONA_SETTING_INVALID") return [];
  const issues = (error.details as { issues?: unknown } | undefined)?.issues;
  if (!Array.isArray(issues)) return [];
  return issues.flatMap((issue) => {
    if (!issue || typeof issue !== "object") return [];
    const { field, language, reason } = issue as { field?: unknown; language?: unknown; reason?: unknown };
    const fieldName = typeof field === "string" ? field.split(".").at(-1) ?? field : "";
    const subject = PERSONA_FIELD[fieldName] ?? "This text";
    const where = typeof language === "string" && LANGUAGE_LABEL[language] ? ` in ${LANGUAGE_LABEL[language]}` : "";
    if (reason === "claims_to_be_human") return [`${subject}${where} says the agent is a person. The agent never claims to be one.`];
    if (reason === "mentions_handover") return [`${subject}${where} says a person will reply. Only the message for a customer who asks for a person may say that.`];
    return [`${subject}${where} breaks the agent's persona rules.`];
  });
}

/** When the daily test allowance comes back, from a `429 TEST_CHAT_LIMIT_REACHED`. */
export function testLimitDetails(error: unknown): { limit: number | null; resetsAt: string | null } | null {
  if (!(error instanceof YDeckApiError) || error.code !== "TEST_CHAT_LIMIT_REACHED") return null;
  const details = (error.details ?? {}) as { limit?: unknown; resetsAt?: unknown };
  return {
    limit: typeof details.limit === "number" ? details.limit : null,
    resetsAt: typeof details.resetsAt === "string" ? details.resetsAt : null,
  };
}
