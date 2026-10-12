import type { MessageKey } from "@/src/i18n/dictionaries/en";

export type { MessageKey };

/** The stem of a key that has plural forms: `x` for `x.one` and `x.other`. */
export type PluralKey = { [K in MessageKey]: K extends `${infer Stem}.other` ? Stem : never }[MessageKey];

/**
 * What another language's dictionary may contain: any English key, and the
 * plural forms English does not have. Russian needs `.few` and `.many`.
 */
export type DictionaryKey = MessageKey | `${PluralKey}.${"one" | "few" | "many" | "other"}`;
export type Dictionary = Partial<Record<DictionaryKey, string>>;
