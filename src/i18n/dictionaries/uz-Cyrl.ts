import type { Dictionary } from "@/src/i18n/keys";

/**
 * Uzbek, Cyrillic script: corrections only.
 *
 * Every other key is the Latin text (uz-Latn.ts) converted by rule
 * (uzbek-script.ts). An entry belongs here when the rule gets a word wrong,
 * which happens with borrowed words: the rule knows "-tsiya" is "-ция" and a
 * few words with a soft sign, and nothing else about them.
 *
 * Correct the Latin text first if the wording itself is wrong; add an entry
 * here only when the Latin is right and its Cyrillic is not.
 */
export const uzCyrlOverrides: Dictionary = {};
