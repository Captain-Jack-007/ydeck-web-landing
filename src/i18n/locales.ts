/**
 * The languages of the signed-in console.
 *
 * The same four codes the server uses for a person's `preferredLanguage` and for
 * the texts the agent writes, so one choice means one thing everywhere. Uzbek is
 * two entries because it is two scripts, and people read one of them.
 */
export const LOCALES = ["en", "ru", "uz-Latn", "uz-Cyrl"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Each language named in itself: a person looking for theirs may not read the current one. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ru: "Русский",
  "uz-Latn": "Oʻzbekcha",
  "uz-Cyrl": "Ўзбекча",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** What `Intl` calls each locale. Both Uzbek scripts share the language's plural rules. */
export const INTL_LOCALE: Record<Locale, string> = {
  // British conventions: day before month and a 24-hour clock, as the other three languages write them.
  en: "en-GB",
  ru: "ru",
  "uz-Latn": "uz-Latn",
  "uz-Cyrl": "uz-Cyrl",
};
