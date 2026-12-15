/**
 * Uzbek Latin to Cyrillic, by rule.
 *
 * The console's Uzbek is written once, in Latin, and the Cyrillic dictionary is
 * this conversion of it plus hand corrections (dictionaries/uz-Cyrl.ts). The
 * rules are the server's (src/modules/salesOperator/uzbekScript.ts), so the
 * console's Cyrillic and the agent's automatic Cyrillic read the same.
 *
 * Two things are never converted: `{placeholders}`, which are names, not Uzbek,
 * and the words in KEEP_LATIN, which are brand and format names people know in
 * Latin letters whatever script the sentence is in.
 */

const APOSTROPHE = "['‘’ʻʼ`´]";
const VOWELS_LATIN = "aeiouAEIOU";

/**
 * Borrowed words the Latin spelling says less about than the Cyrillic one needs: the soft sign is not written
 * in Latin. Matched at the start of a word only. "parol" and "model" keep the sign only as whole words
 * ("пароль", but "паролни").
 */
const WORDS: [RegExp, string][] = [
  [/^kompyuter/iu, "компьютер"],
  [/^parol(?![\p{L}ʻʼ'‘’])/iu, "пароль"],
  [/^model(?![\p{L}ʻʼ'‘’])/iu, "модель"],
];

const DIGRAPHS: [RegExp, string][] = [
  // "-tsiya", "-tsion": always a borrowed word, written with "ц" (авторизация). Elsewhere "ts" is two
  // letters, as in "ketsa" (кетса).
  [/^ts(?=i(?:ya|o))/iu, "ц"],
  // "yoʻq", "yoʻl": y + oʻ, not the letter "yo" followed by a stray mark.
  [new RegExp(`^yo${APOSTROPHE}`, "iu"), "йў"],
  [new RegExp(`^o${APOSTROPHE}`, "iu"), "ў"],
  [new RegExp(`^g${APOSTROPHE}`, "iu"), "ғ"],
  [/^sh/iu, "ш"],
  [/^ch/iu, "ч"],
  [/^yo/iu, "ё"],
  [/^yu/iu, "ю"],
  [/^ya/iu, "я"],
  [/^ye/iu, "е"],
];

const LETTERS: Record<string, string> = {
  a: "а", b: "б", d: "д", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п",
  q: "қ", r: "р", s: "с", t: "т", u: "у", v: "в", x: "х", y: "й", z: "з", c: "с", w: "в",
};

function convert(text: string): string {
  let output = "";
  let index = 0;
  while (index < text.length) {
    const rest = text.slice(index);
    const character = text[index]!;
    const previous = text[index - 1] ?? "";
    const upper = character !== character.toLowerCase() && character === character.toUpperCase();
    const digraph = (/\p{L}/u.test(previous) ? undefined : WORDS.find(([pattern]) => pattern.test(rest))) ?? DIGRAPHS.find(([pattern]) => pattern.test(rest));
    if (digraph) {
      // A capital that became two letters keeps only its first in upper case: "Yoʻq" is "Йўқ".
      output += upper ? digraph[1].charAt(0).toUpperCase() + digraph[1].slice(1) : digraph[1];
      index += rest.match(digraph[0])![0].length;
      continue;
    }
    const lower = character.toLowerCase();
    let cyrillic: string | undefined;
    // "e" is "э" at the start of a word and after a vowel, "е" elsewhere.
    if (lower === "e") cyrillic = !/\p{L}/u.test(previous) || VOWELS_LATIN.includes(previous) ? "э" : "е";
    else if (new RegExp(`^${APOSTROPHE}$`, "u").test(character)) cyrillic = /\p{L}/u.test(previous) ? "ъ" : character;
    else cyrillic = LETTERS[lower];
    output += cyrillic === undefined ? character : upper ? cyrillic.toUpperCase() : cyrillic;
    index += 1;
  }
  return output;
}

/** Names people know in Latin letters. Matched as whole words, any case. */
export const KEEP_LATIN = [
  "YDeck", "ydeck", "Sales Agent", "Sales Operator", "Instagram", "Telegram", "Facebook", "Messenger", "WhatsApp", "Meta",
  "Click", "Payme", "Uzum", "PDF", "DOCX", "TXT", "CSV", "XLSX", "MB", "UZS", "USD", "URL", "API", "ID", "AI", "Desktop",
  "Asia/Tashkent", "Excel", "macOS", "Windows", "PPTX", "HTML", "PowerPoint", "Keynote", "Google", "Apple silicon", "1C", "SAP", "Cloud", "Beta",
  "Report Agent", "Company Intelligence", "Finance Agent", "Operations Agent", "Aisha",
];

const KEEP = new RegExp(`(\\{[^{}]*\\}|<[^<>]+>|(?<![\\p{L}\\p{N}])(?:${KEEP_LATIN.map((word) => word.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}]))`, "u");

export function uzbekLatinToCyrillic(text: string): string {
  return text.split(KEEP).map((part, index) => (index % 2 === 1 ? part : convert(part))).join("");
}
