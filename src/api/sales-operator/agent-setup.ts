import { apiRequest, YDeckApiError } from "@/src/api/client";
import type { MessageKey, PluralKey } from "@/src/i18n/keys";

/**
 * Agent setup: readiness, the "how it behaves" settings, learning, and the test
 * conversation.
 *
 * Shapes follow docs/server-contract/frontend-types.ts, "agent setup". Reading
 * needs `knowledge.read`, which every role holds; saving, learning and testing
 * need `knowledge.manage` (owners and admins).
 *
 * The settings live in the same document as the Sales configuration, so they
 * share its revision: a save through `PUT /configuration` moves the revision
 * this page holds, and the other way round.
 *
 * Nothing here returns words. A helper that has something to say returns the
 * dictionary key for it, so the same rule reads right in every language.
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
  /** Low-risk facts from the shop's own material are approved without the owner. */
  autoApproveLowRisk: boolean;
  /** The agent may learn from what the team wrote to customers. */
  learnFromTeamReplies: boolean;
  willBuyCheckIn: { enabled: boolean; texts: LanguageTexts; automatic: UzbekScript[] };
  templates: Record<TemplateField, LocalizedTexts>;
  /** As stored. Absent on a server that does not send it yet. */
  companyName?: string;
  contactDetails?: string;
  /**
   * What the approved company knowledge says. Suggestions only: nothing is
   * used until it is saved like any other setting. Absent on an older server.
   */
  fromSources?: SettingsFromSources;
  revision: number;
};

export type SettingsFromSources = {
  companyName: string | null;
  contactDetails: string | null;
  replyLanguages: ReplyLanguage[] | null;
  /** Set when the sources' hours read as a weekly schedule. */
  businessHours: BusinessHours | null;
  /** The sources' hours in their own words. */
  hoursText: string | null;
  /** The owner's account time zone. */
  timezone: string | null;
};

export type AgentBehaviourPatch = {
  companyName?: string;
  contactDetails?: string;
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
  autoApproveLowRisk?: boolean;
  learnFromTeamReplies?: boolean;
  willBuyCheckIn?: { enabled?: boolean; texts?: Partial<LanguageTexts> };
  templates?: Partial<Record<TemplateField, Partial<LanguageTexts>>>;
};

/** The four required steps, in the order they happen. */
export type ReadinessKey = "channel_connected" | "learning_done" | "money_facts_confirmed" | "tested";
/** Settings the agent works without. */
export type ReadinessOptionalKey = "tone" | "business_basics" | "holding_message";
export type LearningState = "not_started" | "learning" | "done" | "learning_more" | "failed";

export type ReadinessItem = {
  key: ReadinessKey | string;
  done: boolean;
  weight: number;
  action: string;
  required: true;
  detail: Record<string, number | string | boolean | null>;
};

export type AgentReadiness = {
  /** The sum of the weights of the done required items, 0–100. Optional items never count. */
  score: number;
  items: ReadinessItem[];
  /** `usingDefault`: the built-in setting is in use, and the agent works with it. */
  optional: { key: ReadinessOptionalKey | string; done: boolean; usingDefault: boolean; action: string }[];
  /** Today's test messages. Absent on a server that does not send it yet. */
  testChat?: { limit: number; used: number; remaining: number; resetsAt: string };
};

export type AgentTestDecision = "replied" | "clarifying_question" | "flagged" | "spam";
export type TestCustomerLanguage = "auto" | AgentSetupLanguage;

export type AgentTestResponse = {
  /** Sent back with the next message, so a follow-up is read with what came before. */
  sessionId: string;
  reply: string | null;
  decision: AgentTestDecision;
  /** Why the team would be notified, or null. */
  wouldFlag: { reasonCode: string; reasonText: string } | null;
  language: string;
  intent: string;
  /** Approved facts the answer was written from. */
  factsUsed: { id: string; text: string; category: string; sources: { id: string | null; name: string }[] }[];
  /** Passages of approved sources the answer drew on, per source. */
  passagesUsed: { sourceId: string; sourceName: string; count: number }[];
  sourcesUsed: { id: string; name: string }[];
  /** What a real reply like this would cost. Information only: a test is never charged. */
  wouldCharge: { credits: number; purpose: string; basis: "charged" | "would_be" };
  turn: number;
  testsRemainingToday: number;
};

export type AutoLearningStart = {
  started: boolean;
  state: { startedAt: string | null; finishedAt: string | null; steps: Record<string, string> } | null;
};

/** Test messages a workspace may send per day (the server's TEST_CHAT_DAILY_LIMIT). */
export const DAILY_TEST_LIMIT = 50;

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

/**
 * One message of a test conversation. The server never sends, queues or stores
 * a message for it. `sessionId` continues a conversation; without it one starts.
 */
export function testAgent(
  workspaceId: string,
  input: { message: string; sessionId?: string | null; customerLanguage?: TestCustomerLanguage },
) {
  return apiRequest<AgentTestResponse>(`${basePath(workspaceId)}/test`, {
    method: "POST",
    body: {
      message: input.message,
      // Strict body: a null or an empty id is a 400, so each is left out instead.
      ...(input.sessionId ? { sessionId: input.sessionId } : {}),
      ...(input.customerLanguage ? { customerLanguage: input.customerLanguage } : {}),
    },
  });
}

/** "New conversation". Forgetting one that is already gone is not an error. */
export function resetAgentTest(workspaceId: string, sessionId: string) {
  return apiRequest<null>(`${basePath(workspaceId)}/test/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
}

/** Starts the agent's own learning by hand. It runs in the background; readiness shows how far it got. */
export function startLearning(workspaceId: string) {
  return apiRequest<AutoLearningStart>(`${basePath(workspaceId)}/learn`, { method: "POST", body: {} });
}

/* --- Presentation ----------------------------------------------------------- */

export const LANGUAGES: { key: AgentSetupLanguage; label: MessageKey }[] = [
  { key: "en", label: "common.language.en" },
  { key: "ru", label: "common.language.ru" },
  { key: "uz-Latn", label: "common.language.uzLatn" },
  { key: "uz-Cyrl", label: "common.language.uzCyrl" },
];

export const REPLY_LANGUAGES: { key: ReplyLanguage; label: MessageKey }[] = [
  { key: "uz", label: "common.language.uz" },
  { key: "ru", label: "common.language.ru" },
  { key: "en", label: "common.language.en" },
];

export const TONE_PRESETS: { key: TonePreset; label: MessageKey; hint: MessageKey }[] = [
  { key: "friendly", label: "voice.tone.friendly", hint: "voice.tone.friendly.hint" },
  { key: "professional", label: "voice.tone.professional", hint: "voice.tone.professional.hint" },
  { key: "short", label: "voice.tone.short", hint: "voice.tone.short.hint" },
];

export const WEEKDAYS: { key: Weekday; label: MessageKey }[] = [
  { key: "mon", label: "hours.day.mon" }, { key: "tue", label: "hours.day.tue" }, { key: "wed", label: "hours.day.wed" },
  { key: "thu", label: "hours.day.thu" }, { key: "fri", label: "hours.day.fri" }, { key: "sat", label: "hours.day.sat" },
  { key: "sun", label: "hours.day.sun" },
];

export const MAX_INTERVALS_PER_DAY = 3;

export function emptyBusinessHours(): BusinessHours {
  return { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
}

/** Something to say about one weekday: a dictionary key, and the day it is about. */
export type HoursIssue = { key: MessageKey; day: Weekday };

/**
 * Why these hours cannot be saved, or null when they can.
 *
 * The same rules the server applies, checked first so the person sees which day
 * is wrong instead of a generic 400.
 */
export function businessHoursIssue(hours: BusinessHours): HoursIssue | null {
  for (const { key: day } of WEEKDAYS) {
    const slots = hours[day] ?? [];
    if (slots.length > MAX_INTERVALS_PER_DAY) return { key: "hours.issue.max", day };
    for (let index = 0; index < slots.length; index += 1) {
      const slot = slots[index]!;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.from) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.to)) return { key: "hours.issue.both", day };
      if (slot.from >= slot.to) return { key: "hours.issue.order", day };
      if (index > 0 && slots[index - 1]!.to > slot.from) return { key: "hours.issue.overlap", day };
    }
  }
  return null;
}

/**
 * Where an action on the readiness card lands: a card on this page and the one
 * field in it to highlight and focus, another page, or the test chat.
 */
export type ReadinessTarget =
  | { section: string; field: string }
  | { href: string }
  | { chat: true };

export type JumpTarget = Extract<ReadinessTarget, { section: string }>;

/** Where each optional setting is adjusted. */
export const OPTIONAL_TARGET: Record<ReadinessOptionalKey, { label: MessageKey; target: JumpTarget }> = {
  tone: { label: "readiness.optional.tone", target: { section: "voice", field: "field-tone" } },
  business_basics: { label: "readiness.optional.hours", target: { section: "business", field: "field-company" } },
  holding_message: { label: "readiness.optional.messages", target: { section: "holding", field: "holding-text-field" } },
};

export type ReadinessStepView = {
  title: MessageKey;
  action: MessageKey;
  target: ReadinessTarget;
  /** The line under the title: a plain key, or a plural with its count. */
  text: { key: MessageKey; params?: Record<string, string | number> } | { plural: PluralKey; count: number };
  /** 0–100 for the learning step's bar; null for a step that has none. */
  progress: number | null;
  /** The step has an action to offer right now. Learning has none while it runs: it is not the owner's to do. */
  actionable: boolean;
};

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/**
 * How one required step reads. The step's state is the server's; this only
 * chooses the words and where its action goes.
 */
export function readinessStepView(item: ReadinessItem, context: { channelConnected: boolean }): ReadinessStepView | null {
  const detail = item.detail ?? {};
  switch (item.key) {
    case "channel_connected":
      return {
        title: "readiness.channel.title",
        action: "readiness.channel.action",
        target: { href: "/sales-operator/channels" },
        text: item.done ? { plural: "readiness.channel.done", count: number(detail.connected) } : { key: "readiness.channel.todo" },
        progress: null,
        actionable: !item.done,
      };
    case "learning_done": {
      const state = (detail.state as LearningState | undefined) ?? (item.done ? "done" : "not_started");
      const read = number(detail.sourcesRead);
      const text: ReadinessStepView["text"] = state === "done" ? { plural: "readiness.learning.done", count: read }
        : state === "learning_more" ? { key: "readiness.learning.more", params: { count: read } }
          : state === "learning" ? { key: "readiness.learning.learning" }
            : state === "failed" ? { key: "readiness.learning.failed" }
            : context.channelConnected ? { key: "readiness.learning.notStarted" } : { key: "readiness.learning.waitingForChannel" };
      return {
        title: "readiness.learning.title",
        action: state === "failed" ? "readiness.learning.failedAction" : "readiness.learning.action",
        target: state === "failed" ? { section: "knowledge", field: "knowledge-list" } : { section: "knowledge", field: "knowledge-actions" },
        text,
        progress: Math.max(0, Math.min(100, number(detail.progress))),
        // Offered only when nothing has started and there is a channel to learn from.
        // Or when a source was added and nothing could be learned from it: the owner reads it again.
        actionable: (state === "not_started" && context.channelConnected) || state === "failed",
      };
    }
    case "money_facts_confirmed": {
      const toConfirm = number(detail.toConfirm);
      return {
        title: "readiness.money.title",
        action: "readiness.money.action",
        target: { section: "knowledge", field: "knowledge-confirm" },
        text: item.done ? { key: "readiness.money.done" } : toConfirm > 0 ? { plural: "readiness.money.todo", count: toConfirm } : { key: "readiness.money.nothingYet" },
        progress: null,
        actionable: !item.done && toConfirm > 0,
      };
    }
    case "tested":
      return {
        title: "readiness.tested.title",
        action: "readiness.tested.action",
        target: { chat: true },
        text: item.done ? { key: "readiness.tested.done" } : { key: "readiness.tested.todo", params: { sent: Math.min(number(detail.sent), number(detail.needed)), needed: number(detail.needed) } },
        progress: null,
        actionable: !item.done,
      };
    default:
      // A step added on the server later is not shown until the console knows what to call it.
      return null;
  }
}

/** One thing a refused text got wrong: which field, which language, which rule. */
export type PersonaIssue = { field: MessageKey; language: MessageKey | null; reason: "human" | "handover" | "other" };

const PERSONA_FIELD: Record<string, MessageKey> = {
  texts: "persona.field.texts",
  personTexts: "persona.field.personTexts",
  greeting: "persona.field.greeting",
  disclosure: "persona.field.disclosure",
  outOfHours: "persona.field.outOfHours",
  outOfHoursResponse: "persona.field.outOfHours",
};

const LANGUAGE_KEY: Record<string, MessageKey> = Object.fromEntries(LANGUAGES.map((language) => [language.key, language.label]));

/**
 * What is behind a `422 PERSONA_SETTING_INVALID`.
 *
 * The server names the field, the language and the rule that was broken; the
 * generic message alone would leave the owner guessing which of four texts to
 * change.
 */
export function personaIssues(error: unknown): PersonaIssue[] {
  if (!(error instanceof YDeckApiError) || error.code !== "PERSONA_SETTING_INVALID") return [];
  const issues = (error.details as { issues?: unknown } | undefined)?.issues;
  if (!Array.isArray(issues)) return [];
  return issues.flatMap((issue): PersonaIssue[] => {
    if (!issue || typeof issue !== "object") return [];
    const { field, language, reason } = issue as { field?: unknown; language?: unknown; reason?: unknown };
    const fieldName = typeof field === "string" ? field.split(".").at(-1) ?? field : "";
    return [{
      field: PERSONA_FIELD[fieldName] ?? "persona.field.other",
      language: typeof language === "string" ? LANGUAGE_KEY[language] ?? null : null,
      reason: reason === "claims_to_be_human" ? "human" : reason === "mentions_handover" ? "handover" : "other",
    }];
  });
}

/** The server's placeholder names: a workspace still called one of these has not named itself. */
const PLACEHOLDER_COMPANY_NAMES = new Set(["company", "компания", "kompaniya"]);

/** Whether a company name is one a person chose. */
export function companyNameIsSet(name: string | null | undefined): boolean {
  const trimmed = (name ?? "").trim();
  return Boolean(trimmed) && !PLACEHOLDER_COMPANY_NAMES.has(trimmed.toLocaleLowerCase());
}

/**
 * Why a test message got no answer.
 *
 * The codes the console has its own words for are named; for anything else the
 * server's sentence is shown as it is, because it knows more than a generic
 * "try again" does.
 */
export type TestFailure =
  | { kind: "limit"; limit: number | null; resetsAt: string | null }
  | { kind: "known"; key: MessageKey; retryable: boolean }
  | { kind: "server"; message: string; retryable: boolean }
  | { kind: "unknown" };

const TEST_ERROR_KEY: Record<string, MessageKey> = {
  MODEL_NOT_CONFIGURED: "chat.error.MODEL_NOT_CONFIGURED",
  MODEL_UNAVAILABLE: "chat.error.MODEL_UNAVAILABLE",
  NO_KNOWLEDGE_YET: "chat.error.NO_KNOWLEDGE_YET",
};

export function testFailure(error: unknown): TestFailure {
  if (!(error instanceof YDeckApiError)) return { kind: "unknown" };
  const details = (error.details ?? {}) as { limit?: unknown; resetsAt?: unknown; retryable?: unknown };
  if (error.code === "TEST_CHAT_LIMIT_REACHED") {
    return {
      kind: "limit",
      limit: typeof details.limit === "number" ? details.limit : null,
      resetsAt: typeof details.resetsAt === "string" ? details.resetsAt : null,
    };
  }
  // `details.retryable` is the server's own word; the top-level flag is true for every 5xx.
  const retryable = details.retryable === true;
  if (TEST_ERROR_KEY[error.code]) return { kind: "known", key: TEST_ERROR_KEY[error.code]!, retryable };
  if (error.status === 403) return { kind: "known", key: "chat.error.forbidden", retryable: false };
  return error.message ? { kind: "server", message: error.message, retryable } : { kind: "unknown" };
}

const REASON_KEY: Record<string, MessageKey> = {
  complaint: "chat.reason.complaint",
  asked_for_person: "chat.reason.asked_for_person",
  no_approved_answer: "chat.reason.no_approved_answer",
};

/** Why the team would be notified, in the console's words. */
export function flagReasonKey(reasonCode: string | null | undefined): MessageKey {
  return (reasonCode && REASON_KEY[reasonCode]) || "chat.reason.other";
}

/* ------------------------------------------------------------------ suggestions from company knowledge */


/** Hours with at least one day open. A week with every day closed means the hours are not set. */
export function hasOpenHours(hours: BusinessHours | null | undefined): boolean {
  return Boolean(hours) && Object.values(hours!).some((slots) => slots.length > 0);
}

function sameHours(a: BusinessHours, b: BusinessHours): boolean {
  return WEEKDAYS.every(({ key }) => JSON.stringify(a[key] ?? []) === JSON.stringify(b[key] ?? []));
}

/**
 * How one setting stands against the company knowledge.
 *
 * `empty`: the setting has no value of its own (or still the starting one),
 * and the sources have one to offer. `differs`: the owner's value and the
 * sources disagree; the owner's value stays, and the sources are shown beside
 * it. null: nothing to say.
 */
export type SourceSuggestion<T> = { state: "empty" | "differs"; value: T } | null;

export type SettingSuggestions = {
  companyName: SourceSuggestion<string>;
  contactDetails: SourceSuggestion<string>;
  replyLanguages: SourceSuggestion<ReplyLanguage[]>;
  businessHours: SourceSuggestion<BusinessHours>;
  timezone: SourceSuggestion<string>;
};

/**
 * What to offer on the settings page. `fallbackTimeZone` is offered when no
 * zone is set and the sources name none.
 */
export function settingSuggestions(behaviour: AgentBehaviour, fallbackTimeZone: string): SettingSuggestions {
  const sources = behaviour.fromSources;
  const text = (own: string | undefined, suggested: string | null | undefined, isEmpty: (value: string) => boolean): SourceSuggestion<string> => {
    if (own === undefined || !suggested) return null;
    if (isEmpty(own)) return { state: "empty", value: suggested };
    return own.trim().toLocaleLowerCase() === suggested.trim().toLocaleLowerCase() ? null : { state: "differs", value: suggested };
  };
  const languages = sources?.replyLanguages ?? null;
  const sameLanguages = languages !== null
    && languages.length === behaviour.replyLanguages.length
    && languages.every((language) => behaviour.replyLanguages.includes(language));
  const hours = sources?.businessHours ?? null;
  const hoursSet = hasOpenHours(behaviour.businessHours) || (behaviour.businessHours === null && behaviour.hoursNote.trim() !== "");
  return {
    companyName: text(behaviour.companyName, sources?.companyName, (value) => !companyNameIsSet(value)),
    contactDetails: text(behaviour.contactDetails, sources?.contactDetails, (value) => !value.trim()),
    // Reply languages always hold at least one: the sources are only ever shown beside them.
    replyLanguages: languages && !sameLanguages ? { state: "differs", value: languages } : null,
    businessHours: !hours
      ? null
      : !hoursSet
        ? { state: "empty", value: hours }
        : behaviour.businessHours && hasOpenHours(behaviour.businessHours) && !sameHours(behaviour.businessHours, hours)
          ? { state: "differs", value: hours }
          : null,
    timezone: behaviour.timezone ? null : { state: "empty", value: sources?.timezone ?? fallbackTimeZone },
  };
}

/** One save that fills every empty setting the sources have a value for. Never touches a value the owner set. */
export function useAllSuggestionsPatch(suggestions: SettingSuggestions): AgentBehaviourPatch {
  const patch: AgentBehaviourPatch = {};
  if (suggestions.companyName?.state === "empty") patch.companyName = suggestions.companyName.value;
  if (suggestions.contactDetails?.state === "empty") patch.contactDetails = suggestions.contactDetails.value;
  if (suggestions.businessHours?.state === "empty") patch.businessHours = suggestions.businessHours.value;
  if (suggestions.timezone?.state === "empty") patch.timezone = suggestions.timezone.value;
  return patch;
}

/** "mon 09:00–18:00" lines for showing suggested hours in words; days with no time are left out. */
export function hoursSummary(hours: BusinessHours): Array<{ day: Weekday; slots: string }> {
  return WEEKDAYS.filter(({ key }) => (hours[key] ?? []).length > 0)
    .map(({ key }) => ({ day: key, slots: hours[key].map((slot) => `${slot.from}–${slot.to}`).join(", ") }));
}
