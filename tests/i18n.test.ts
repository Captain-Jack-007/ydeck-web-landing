import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { en, type MessageKey } from "@/src/i18n/dictionaries/en";
import { ru } from "@/src/i18n/dictionaries/ru";
import { uzCyrlOverrides } from "@/src/i18n/dictionaries/uz-Cyrl";
import { uzLatn } from "@/src/i18n/dictionaries/uz-Latn";
import { LOCALES, LOCALE_NAMES, isLocale } from "@/src/i18n/locales";
import { missingKeys, resolvedDictionary, translate, translatePlural, translator } from "@/src/i18n/translate";
import { uzbekLatinToCyrillic } from "@/src/i18n/uzbek-script";
import { REVIEW_PATH, translationReview } from "@/scripts/write-translation-review";

const keys = Object.keys(en) as MessageKey[];
const placeholders = (text: string): string[] => [...(text.match(/\{\w+\}/g) ?? [])].sort();

test("every key has text in Russian and in both Uzbek scripts", () => {
  // The brief: every label exists in en, ru, uz-Latn and uz-Cyrl. A missing
  // one would fall back to English, which is a hole, not a crash.
  assert.deepEqual(missingKeys("ru"), []);
  assert.deepEqual(missingKeys("uz-Latn"), []);
  assert.deepEqual(missingKeys("uz-Cyrl"), []);
});

test("no language has a key English does not know", () => {
  const known = new Set<string>(keys);
  const pluralStems = new Set(keys.filter((key) => key.endsWith(".other")).map((key) => key.slice(0, -".other".length)));
  const allowed = (key: string) => known.has(key) || [".one", ".few", ".many", ".other"].some((form) => key.endsWith(form) && pluralStems.has(key.slice(0, -form.length)));
  for (const [name, dictionary] of [["ru", ru], ["uz-Latn", uzLatn], ["uz-Cyrl", uzCyrlOverrides]] as const) {
    assert.deepEqual(Object.keys(dictionary).filter((key) => !allowed(key)), [], `${name} has keys nothing asks for`);
  }
});

test("a translation keeps every placeholder of the English text", () => {
  for (const locale of ["ru", "uz-Latn", "uz-Cyrl"] as const) {
    const resolved = resolvedDictionary(locale);
    for (const key of keys) {
      // A plural form may leave `{count}` out ("1 шаг" could be written "один шаг"); nothing else may go missing.
      const expected = placeholders(en[key]).filter((name) => !(name === "{count}" && /\.(one|other)$/.test(key)));
      const actual = placeholders(resolved[key]);
      for (const name of expected) assert.ok(actual.includes(name), `${locale} ${key} lost ${name}: ${resolved[key]}`);
      for (const name of actual) assert.ok(placeholders(en[key]).includes(name), `${locale} ${key} invented ${name}`);
    }
  }
});

test("a raw key never reaches the screen", () => {
  for (const locale of LOCALES) {
    const resolved = resolvedDictionary(locale);
    for (const key of keys) {
      assert.ok(resolved[key].length > 0, `${locale} ${key} is empty`);
      assert.notEqual(resolved[key], key);
    }
  }
  // A key that does not exist at all yields nothing rather than its own name.
  assert.equal(translate("ru", "no.such.key" as MessageKey), "");
});

test("a language that lacks a key shows the English text", () => {
  const key = "common.save";
  const original = ru[key];
  delete ru[key];
  try {
    assert.equal(translate("ru", key), "Save");
  } finally {
    ru[key] = original;
  }
});

test("placeholders are filled, and an unknown one is left visible rather than dropped", () => {
  assert.equal(translate("en", "shell.plan", { plan: "Free", role: "Owner" }), "Free plan · Owner");
  assert.equal(translate("en", "shell.plan", { plan: "Free" }), "Free plan · {role}");
  assert.equal(translate("ru", "knowledge.source.deleted", { title: "Прайс" }), "«Прайс» удалён.");
});

test("plurals follow each language's own rules", () => {
  const steps = (locale: (typeof LOCALES)[number], count: number) => translatePlural(locale, "readiness.stepsLeft", count);
  assert.deepEqual([1, 2].map((count) => steps("en", count)), ["1 step left", "2 steps left"]);
  // Russian: 1 шаг, 2–4 шага, 5–20 шагов, 21 шаг, 22 шага.
  assert.deepEqual([1, 2, 5, 11, 21, 22, 25].map((count) => steps("ru", count)), [
    "Остался 1 шаг", "Осталось 2 шага", "Осталось 5 шагов", "Осталось 11 шагов", "Остался 21 шаг", "Осталось 22 шага", "Осталось 25 шагов",
  ]);
  assert.deepEqual([1, 4].map((count) => steps("uz-Latn", count)), ["1 ta qadam qoldi", "4 ta qadam qoldi"]);
  assert.equal(steps("uz-Cyrl", 4), "4 та қадам қолди");
  // A form the language does not write falls back to its `.other`, then to English.
  assert.equal(translatePlural("uz-Latn", "chat.cost", 3), "Bunday javob 3 kredit turardi.");
});

test("Uzbek Cyrillic is the Latin text converted by rule, with names and placeholders left alone", () => {
  assert.equal(uzbekLatinToCyrillic("Agentingiz nimalarni biladi"), "Агентингиз нималарни билади");
  assert.equal(uzbekLatinToCyrillic("Oʻzbekcha, gʻalaba, shahar, choy, yetti, eshik"), "Ўзбекча, ғалаба, шаҳар, чой, етти, эшик");
  assert.equal(uzbekLatinToCyrillic("maʼlumot, aʼzo"), "маълумот, аъзо");
  // "yoʻq" is y + oʻ. Read as "yo" + a mark it came out "ёъқ".
  assert.equal(uzbekLatinToCyrillic("Hali lidlar yoʻq. Yoʻl."), "Ҳали лидлар йўқ. Йўл.");
  assert.equal(uzbekLatinToCyrillic("{count} ta kanal ulangan."), "{count} та канал уланган.");
  assert.equal(uzbekLatinToCyrillic("Sales Agent kutayotgan mijozga Instagram dagidek javob berdi."), "Sales Agent кутаётган мижозга Instagram дагидек жавоб берди.");
  assert.equal(uzbekLatinToCyrillic("PDF, DOCX yoki XLSX, 10 MB gacha"), "PDF, DOCX ёки XLSX, 10 MB гача");
  assert.equal(translate("uz-Cyrl", "nav.conversations"), "Суҳбатлар");
  // Borrowed words: "-tsiya" is "-ция", while "ts" in an Uzbek word stays two letters.
  assert.equal(uzbekLatinToCyrillic("Integratsiyalar, avtorizatsiyani, operatsion"), "Интеграциялар, авторизацияни, операцион");
  assert.equal(uzbekLatinToCyrillic("ketsa, aytsa"), "кетса, айтса");
  assert.equal(translate("uz-Cyrl", "shell.title.integrations"), "Интеграциялар");
  // The soft sign Latin does not write: always in "компьютер", in "пароль" and "модель" only as whole words.
  assert.equal(uzbekLatinToCyrillic("Kompyuter, kompyuterning"), "Компьютер, компьютернинг");
  assert.equal(uzbekLatinToCyrillic("Parol oʻrnating. Parolni, modeli, model."), "Пароль ўрнатинг. Паролни, модели, модель.");
});

test("a hand-written Cyrillic entry replaces the converted one", () => {
  // The way out when the rule gets a word wrong. Every entry must be for a key that exists.
  for (const key of Object.keys(uzCyrlOverrides)) assert.ok(key in en, key);
  assert.equal(resolvedDictionary("uz-Cyrl")["nav.home"], uzbekLatinToCyrillic(uzLatn["nav.home"]!));
});

test("the four languages are the server's four, each named in itself", () => {
  assert.deepEqual([...LOCALES], ["en", "ru", "uz-Latn", "uz-Cyrl"]);
  assert.deepEqual(LOCALE_NAMES, { en: "English", ru: "Русский", "uz-Latn": "Oʻzbekcha", "uz-Cyrl": "Ўзбекча" });
  assert.equal(isLocale("zh"), false, "a profile in Chinese leaves the console in English");
  assert.equal(translator("ru").t("common.save"), "Сохранить");
});

test("the review list is the text the console shows", () => {
  // Someone reads docs/i18n/translation-review.md to check the translations.
  // If it lags behind the dictionaries they are checking words nobody sees.
  assert.equal(readFileSync(REVIEW_PATH, "utf8"), translationReview(), "run: npm run i18n:review");
});
