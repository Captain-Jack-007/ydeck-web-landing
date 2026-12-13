import { en } from "@/src/i18n/dictionaries/en";
import { ru } from "@/src/i18n/dictionaries/ru";
import { uzCyrlOverrides } from "@/src/i18n/dictionaries/uz-Cyrl";
import { uzLatn } from "@/src/i18n/dictionaries/uz-Latn";
import type { Dictionary, DictionaryKey, MessageKey, PluralKey } from "@/src/i18n/keys";
import { DEFAULT_LOCALE, INTL_LOCALE, type Locale } from "@/src/i18n/locales";
import { uzbekLatinToCyrillic } from "@/src/i18n/uzbek-script";

/**
 * Looking a string up.
 *
 * English is the dictionary every key exists in; the other languages may miss a
 * key, and then the English text is shown. A raw key never reaches the screen:
 * a key missing even from English is a bug, and yields an empty string rather
 * than `agentSetup.title` in front of a customer.
 *
 * Uzbek Cyrillic is the Latin text converted by rule (uzbek-script.ts) unless a
 * hand-written entry replaces it. Converted once per key and kept.
 */

export type Params = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: Params) => string;
/** Chooses the plural form by `count`, which is also available as `{count}`. */
export type TranslatePlural = (key: PluralKey, count: number, params?: Params) => string;

/**
 * A sentence that is not written yet: what a helper outside React returns instead of English. `text` is for
 * words that are already someone's own and are shown as they are (a server's explanation, a device's name).
 */
export type Message =
  | { key: MessageKey; params?: Params }
  | { plural: PluralKey; count: number; params?: Params }
  | { text: string };
export type TranslateMessage = (message: Message) => string;

export type { MessageKey, PluralKey };

const dictionaries: Record<Exclude<Locale, "uz-Cyrl">, Dictionary> = { en, ru, "uz-Latn": uzLatn };
const cyrillicCache = new Map<DictionaryKey, string>();

function lookup(locale: Locale, key: DictionaryKey): string | undefined {
  if (locale !== "uz-Cyrl") return dictionaries[locale][key];
  const written = uzCyrlOverrides[key];
  if (written !== undefined) return written;
  const cached = cyrillicCache.get(key);
  if (cached !== undefined) return cached;
  const latin = uzLatn[key];
  if (latin === undefined) return undefined;
  const converted = uzbekLatinToCyrillic(latin);
  cyrillicCache.set(key, converted);
  return converted;
}

function fill(text: string, params: Params | undefined): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  return fill(lookup(locale, key) ?? (en as Dictionary)[key] ?? "", params);
}

const pluralRules = new Map<Locale, Intl.PluralRules>();

/**
 * The form of `stem` for `count`: `.one`, `.few`, `.many` or `.other`, by the
 * language's own rules. Russian needs all four (1 сообщение, 2 сообщения, 5
 * сообщений); English and Uzbek use `.one` and `.other`, and a language that
 * does not have the form the rules ask for falls back to `.other`.
 */
export function translatePlural(locale: Locale, stem: PluralKey, count: number, params?: Params): string {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(INTL_LOCALE[locale]);
    pluralRules.set(locale, rules);
  }
  const key = `${stem}.${rules.select(count)}` as DictionaryKey;
  const fallback = `${stem}.other` as DictionaryKey;
  // English has no `.few` or `.many`: a language missing its own form shows English's by English's rule.
  const english = (en as Dictionary)[`${stem}.${count === 1 ? "one" : "other"}` as DictionaryKey];
  const text = lookup(locale, key) ?? lookup(locale, fallback) ?? english ?? "";
  return fill(text, { count, ...params });
}

export function translateMessage(locale: Locale, message: Message): string {
  if ("text" in message) return message.text;
  if ("plural" in message) return translatePlural(locale, message.plural, message.count, message.params);
  return translate(locale, message.key, message.params);
}

/** A translator bound to one language. */
export function translator(locale: Locale = DEFAULT_LOCALE): { t: Translate; tn: TranslatePlural; tm: TranslateMessage; locale: Locale } {
  return {
    locale,
    t: (key, params) => translate(locale, key, params),
    tn: (stem, count, params) => translatePlural(locale, stem, count, params),
    tm: (message) => translateMessage(locale, message),
  };
}

/** What a locale shows for every key: what the review list is built from. */
export function resolvedDictionary(locale: Locale): Record<MessageKey, string> {
  return Object.fromEntries((Object.keys(en) as MessageKey[]).map((key) => [key, lookup(locale, key) ?? en[key]])) as Record<MessageKey, string>;
}

/** Keys a language has no text of its own for, and so shows in English. */
export function missingKeys(locale: Exclude<Locale, "en">): MessageKey[] {
  return (Object.keys(en) as MessageKey[]).filter((key) => lookup(locale, key) === undefined);
}
