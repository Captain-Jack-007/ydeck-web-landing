/**
 * Initials for an avatar tile.
 *
 * Unicode-aware on purpose: `\W` is `[^A-Za-z0-9_]`, so it deletes Cyrillic
 * and every other non-Latin letter. With it, "Дмитрий Орлов" produced an empty
 * avatar — and this product serves Uzbek and Russian customers, so that was
 * most of a real workspace's leads rendering as blank circles.
 */
export function initials(name: string | null | undefined, max = 2): string {
  if (!name) return "?";
  const letters = name
    .trim()
    .split(/\s+/)
    .map((word) => [...word][0] ?? "")
    .join("")
    .replace(/[^\p{L}\p{N}]/gu, "");
  return letters.slice(0, max).toUpperCase() || "?";
}
