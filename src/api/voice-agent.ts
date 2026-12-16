import { apiRequest } from "@/src/api/client";

/**
 * Voice Agent: the cloud API for the console's Voice Agent workspace.
 *
 * Voice Agent is its own agent (customer service or sales, on calls). It reads the workspace's shared company
 * knowledge, the same that Sales Agent learns from. Phone numbers come once a telephony provider is chosen; until
 * then the console offers test calls in the browser.
 */

export type VoiceLanguage = "uz" | "ru" | "en";
export type VoiceRoleId = "customer_service" | "sales";
export const VOICE_LANGUAGES: VoiceLanguage[] = ["uz", "ru", "en"];
export const VOICE_ROLES: VoiceRoleId[] = ["customer_service", "sales"];

/** Speech engines a workspace can choose per language: Aisha's hosted service, or YDeck's own open-source models. */
export type VoiceSpeechEngine = "aisha" | "open";
export const VOICE_SPEECH_ENGINES: VoiceSpeechEngine[] = ["aisha", "open"];
/** One language's choice for listening (speech to text) and for the voice; null uses the server's default. */
export type VoiceSpeechChoice = { listen: VoiceSpeechEngine | null; speak: VoiceSpeechEngine | null };

export type VoiceAgentStatus = {
  agentId: string;
  /** Whether this workspace has added Voice Agent. Missing on older servers, which had no add step. */
  added?: boolean;
  addedAt?: string | null;
  availability: "coming_soon" | "available";
  canTakeCalls: boolean;
  defaultRole: VoiceRoleId;
  roles: Array<{ id: VoiceRoleId; label: string; outcomes: string[] }>;
  companyKnowledge: { available: boolean };
  browserTest: {
    available: boolean;
    /** listen and speak name the engine each language uses now (its choice, else the server default). */
    languages: Array<{ id: VoiceLanguage; speechReady: boolean; listen?: string; speak?: string }>;
  };
  /** Engines a workspace can choose, and whether each runs on this server. Missing on older servers. */
  speechEngines?: Array<{ id: VoiceSpeechEngine; listen: boolean; speak: boolean }>;
};

export type VoiceAgentSettings = {
  agentName: string | null;
  defaultRole: VoiceRoleId;
  defaultLanguage: VoiceLanguage;
  greetings: Record<VoiceLanguage, string | null>;
  extraInstructions: string | null;
  recordingEnabled: boolean;
  /** Missing on servers from before engines could be chosen. */
  speech?: Record<VoiceLanguage, VoiceSpeechChoice>;
  /** The voice per language, with the engine it belongs to; null keeps the engine's default. Missing on older servers. */
  voices?: Record<VoiceLanguage, VoiceChoice | null>;
  /** How fast the agent speaks, as a multiple of the voice's normal pace. Missing on servers from before it could be set. */
  speakingSpeed?: number;
  updatedAt: string | null;
};

/** A voice picked for a language, with the engine it belongs to. */
export type VoiceChoice = { provider: VoiceSpeechEngine; id: string };

/** The voices one language can use, from the engine that speaks it for the workspace. */
export type VoiceAgentVoiceList = {
  language: VoiceLanguage;
  provider: string;
  voices: Array<{ id: string; name: string; description: string | null }>;
  /** The workspace's voice for the language while it belongs to this engine; null means the engine's default. */
  selected: string | null;
};

export type VoiceAgentSettingsUpdate = Partial<Pick<VoiceAgentSettings, "agentName" | "defaultRole" | "defaultLanguage" | "extraInstructions">> & {
  greetings?: Partial<Record<VoiceLanguage, string | null>>;
  speech?: Record<VoiceLanguage, VoiceSpeechChoice>;
  voices?: Partial<Record<VoiceLanguage, VoiceChoice | null>>;
  speakingSpeed?: number;
};

export type VoiceCall = {
  id: string;
  channel: "browser" | "phone";
  direction: "inbound" | "outbound";
  roleId: VoiceRoleId;
  status: "ringing" | "active" | "completed" | "failed" | "handed_off";
  endReason: string | null;
  language: VoiceLanguage | null;
  callerNumber: string | null;
  isTest: boolean;
  durationSeconds: number;
  creditsCharged: number;
  summary: string | null;
  startedAt: string | null;
  endedAt: string | null;
};

export type VoiceCallListItem = VoiceCall & { firstWords: string | null; turnCount: number };

export type VoiceCallTurn = {
  index: number;
  speaker: "caller" | "agent";
  text: string;
  language: VoiceLanguage | null;
  startMs: number;
  endMs: number;
  responseLatencyMs: number | null;
};

export type VoiceNumber = { id: string; e164: string; label: string | null; roleId: VoiceRoleId; enabled: boolean; provider: string };

export type VoiceAudio = { mimeType: "audio/wav"; base64: string; durationSeconds: number };

export type VoiceTestCallStarted = {
  callId: string;
  roleId: VoiceRoleId;
  language: VoiceLanguage;
  greeting: string;
  audio: VoiceAudio | null;
  companyKnowledge: boolean;
};

export type VoiceTestTurn = {
  callId: string;
  heard: boolean;
  transcript: string;
  reply: string | null;
  language: VoiceLanguage;
  audio: VoiceAudio | null;
  timings: { listenMs: number; thinkMs: number; speakMs: number };
};

function base(workspaceId: string) {
  return `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/voice-agent`;
}

export function getVoiceAgentStatus(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<VoiceAgentStatus>(`${base(workspaceId)}/status`, { signal });
}

/** Adds Voice Agent to the workspace. Adding it again changes nothing. */
export function addVoiceAgent(workspaceId: string) {
  return apiRequest<{ added: boolean; addedAt: string | null }>(`${base(workspaceId)}/install`, { method: "POST" });
}

/** Removes Voice Agent from the workspace; its settings and calls stay for when it is added back. */
export function removeVoiceAgent(workspaceId: string) {
  return apiRequest<{ added: boolean; addedAt: string | null }>(`${base(workspaceId)}/install`, { method: "DELETE" });
}

/** Whether a status says the workspace has Voice Agent. An older server has no add step, so its answer counts as added. */
export function isVoiceAgentAdded(status: Pick<VoiceAgentStatus, "added"> | null | undefined): boolean {
  return Boolean(status) && status!.added !== false;
}

export async function getVoiceAgentSettings(workspaceId: string, signal?: AbortSignal) {
  return (await apiRequest<{ settings: VoiceAgentSettings }>(`${base(workspaceId)}/settings`, { signal })).settings;
}

export function listVoiceAgentVoices(workspaceId: string, language: VoiceLanguage, signal?: AbortSignal) {
  return apiRequest<VoiceAgentVoiceList>(`${base(workspaceId)}/voices?language=${encodeURIComponent(language)}`, { signal });
}

export async function updateVoiceAgentSettings(workspaceId: string, update: VoiceAgentSettingsUpdate) {
  return (await apiRequest<{ settings: VoiceAgentSettings }>(`${base(workspaceId)}/settings`, { method: "PATCH", body: update })).settings;
}

export function listVoiceCalls(workspaceId: string, options: { limit?: number; before?: string | null; channel?: "browser" | "phone" } = {}, signal?: AbortSignal) {
  const query = new URLSearchParams();
  if (options.limit) query.set("limit", String(options.limit));
  if (options.before) query.set("before", options.before);
  if (options.channel) query.set("channel", options.channel);
  const suffix = query.size ? `?${query.toString()}` : "";
  return apiRequest<{ calls: VoiceCallListItem[]; nextBefore: string | null }>(`${base(workspaceId)}/calls${suffix}`, { signal });
}

export function getVoiceCall(workspaceId: string, callId: string, signal?: AbortSignal) {
  return apiRequest<{ call: VoiceCall; turns: VoiceCallTurn[] }>(`${base(workspaceId)}/calls/${encodeURIComponent(callId)}`, { signal });
}

export async function listVoiceNumbers(workspaceId: string, signal?: AbortSignal) {
  return (await apiRequest<{ numbers: VoiceNumber[] }>(`${base(workspaceId)}/numbers`, { signal })).numbers;
}

export function startVoiceTestCall(workspaceId: string, options: { language?: VoiceLanguage; roleId?: VoiceRoleId }) {
  return apiRequest<VoiceTestCallStarted>(`${base(workspaceId)}/test-calls`, { method: "POST", body: options });
}

export function sendVoiceTestTurn(workspaceId: string, callId: string, recording: Blob, options: { language?: VoiceLanguage; signal?: AbortSignal } = {}) {
  const form = new FormData();
  form.append("audio", recording, "speech.wav");
  if (options.language) form.append("language", options.language);
  return apiRequest<VoiceTestTurn>(`${base(workspaceId)}/test-calls/${encodeURIComponent(callId)}/turns`, { method: "POST", body: form, signal: options.signal });
}

export function endVoiceTestCall(workspaceId: string, callId: string) {
  return apiRequest<{ ended: boolean }>(`${base(workspaceId)}/test-calls/${encodeURIComponent(callId)}/end`, { method: "POST" });
}

/** True when the server has no Voice Agent yet, or this person may not see it. */
export function isVoiceAgentUnavailable(code: string | null | undefined, status?: number) {
  return status === 404 || code === "NOT_FOUND" || code === "FORBIDDEN" || status === 403;
}
