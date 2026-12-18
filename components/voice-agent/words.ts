import { YDeckApiError } from "@/src/api/client";
import type { MessageKey } from "@/src/i18n/keys";
import { microphoneProblem } from "@/src/lib/voice/recorder";
import type { VoiceLanguage, VoiceRoleId, VoiceSpeechEngine } from "@/src/api/voice-agent";

export const LANGUAGE_KEYS: Record<VoiceLanguage, MessageKey> = {
  uz: "voice.language.uz",
  ru: "voice.language.ru",
  en: "voice.language.en",
};

export const ENGINE_KEYS: Record<VoiceSpeechEngine, MessageKey> = {
  aisha: "voice.engine.aisha",
  open: "voice.engine.open",
};

/** The engine name for a value the server reports; unknown values (such as a test engine) show as they are. */
export function engineKey(engine: string | null | undefined): MessageKey | null {
  return engine === "aisha" || engine === "open" ? ENGINE_KEYS[engine] : null;
}

export const ROLE_KEYS: Record<VoiceRoleId, MessageKey> = {
  customer_service: "voice.role.customer_service",
  sales: "voice.role.sales",
};

export const ROLE_TEXT_KEYS: Record<VoiceRoleId, MessageKey> = {
  customer_service: "voice.role.customer_service.text",
  sales: "voice.role.sales.text",
};

const OUTCOME_KEYS: Record<string, MessageKey> = {
  answer: "voice.outcome.answer",
  case: "voice.outcome.case",
  lead: "voice.outcome.lead",
  callback_request: "voice.outcome.callback_request",
  handoff: "voice.outcome.handoff",
};

export function outcomeKey(outcome: string): MessageKey | null {
  return OUTCOME_KEYS[outcome] ?? null;
}

/** 0:42, 12:05, 1:02:09 */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = String(whole % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** Response time in seconds with one decimal, such as 1.8 s. */
export function formatLatency(ms: number | null | undefined): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  return `${(ms / 1000).toFixed(1)} s`;
}

const INTL_LOCALES: Record<string, string> = { en: "en-GB", ru: "ru-RU", "uz-Latn": "uz-Latn-UZ", "uz-Cyrl": "uz-Cyrl-UZ" };

export function formatWhen(iso: string | null, locale: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(INTL_LOCALES[locale] ?? locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

export const VOICE_TEST_ERROR_KEYS: Record<string, MessageKey> = {
  VOICE_SPEECH_NOT_CONFIGURED: "voice.test.error.notConfigured",
  VOICE_SPEECH_BALANCE: "voice.test.error.balance",
  VOICE_SPEECH_UNAVAILABLE: "voice.test.error.speechDown",
  VOICE_AUDIO_TOO_SHORT: "voice.test.error.tooShort",
  VOICE_AUDIO_TOO_LONG: "voice.test.error.tooLong",
  VOICE_AUDIO_INVALID: "voice.test.error.audio",
  VOICE_TEST_CALL_NOT_FOUND: "voice.test.error.ended",
  VOICE_TEST_CALL_FULL: "voice.test.error.full",
  VOICE_REPLY_UNAVAILABLE: "voice.test.error.reply",
  TEST_CHAT_LIMIT_REACHED: "voice.test.error.limit",
  RATE_LIMITED: "voice.test.error.rate",
  VOICE_AGENT_NOT_ADDED: "voice.test.error.notAdded",
};
const MIC_KEYS: Record<string, MessageKey> = {
  unsupported: "voice.test.mic.unsupported",
  denied: "voice.test.mic.denied",
  missing: "voice.test.mic.missing",
  failed: "voice.test.mic.failed",
};

/** The message a test call shows for an error from the server or the microphone. */
export function voiceTestErrorKey(error: unknown): MessageKey {
  const mic = microphoneProblem(error);
  if (mic) return MIC_KEYS[mic];
  if (error instanceof YDeckApiError) return VOICE_TEST_ERROR_KEYS[error.code] ?? "voice.test.error.generic";
  return "voice.test.error.generic";
}

/** Why adding failed, in words: a member can't add agents; anything else is worth another try. */
export function addVoiceAgentErrorKey(code: string | null): MessageKey | null {
  if (!code) return null;
  if (code === "FORBIDDEN" || code === "HTTP_403") return "voiceAdd.error.owner";
  return "voiceAdd.error.generic";
}

/** Speaking speeds the settings offer, as multiples of the voice's normal pace. The server's default is 1.2. */
export const VOICE_SPEEDS = [0.9, 1, 1.1, 1.2, 1.3, 1.4] as const;
export const DEFAULT_VOICE_SPEED = 1.2;

/** The speeds to show: the usual ones, plus the saved one if it is set to something else. */
export function voiceSpeedOptions(saved: number | null | undefined): number[] {
  const options: number[] = [...VOICE_SPEEDS];
  if (typeof saved === "number" && !options.some((speed) => Math.abs(speed - saved) < 0.001)) options.push(saved);
  return options.sort((a, b) => a - b);
}

/** A speed as people read it, like 1.2×. */
export function formatVoiceSpeed(speed: number): string {
  return `${Number(speed.toFixed(2))}×`;
}
