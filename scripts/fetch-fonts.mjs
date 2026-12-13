/* Re-download the self-hosted console typefaces.
   Uses curl rather than fetch(): on a slow or restricted connection Node's
   undici gives up at 10s, which is the failure that made next/font fall back
   to system fonts silently. Run from the repo root: node scripts/fetch-fonts.mjs */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const FAMILIES = [
  { slug: "figtree", name: "Figtree", url: "https://fonts.googleapis.com/css2?family=Figtree:wght@300..900&display=swap", variable: "300 900" },
  { slug: "plex-mono", name: "IBM Plex Mono", url: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap" },
];
const get = (url) => execFileSync("curl", ["-s", "-m", "30", "-A", UA, url], { maxBuffer: 1 << 24 });

fs.mkdirSync("public/fonts", { recursive: true });
const faces = [];
for (const fam of FAMILIES) {
  const css = get(fam.url).toString();
  for (const m of css.matchAll(/\/\*\s*([a-z-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g)) {
    const [, subset, body] = m;
    if (!["latin", "latin-ext"].includes(subset)) continue;
    // A variable request returns "font-weight: 300 900"; keep the range so the
    // console's 650 and 750 render as specified instead of snapping to 700/800.
    const weight = fam.variable ?? body.match(/font-weight:\s*(\d+)/)?.[1];
    const src = body.match(/url\((https:[^)]+\.woff2)\)/)?.[1];
    const range = body.match(/unicode-range:\s*([^;]+);/)?.[1]?.trim();
    if (!weight || !src || !range) continue;
    const file = `${fam.slug}-${fam.variable ? "var" : weight}-${subset}.woff2`;
    const buf = get(src);
    if (buf.subarray(0, 4).toString("hex") !== "774f4632") throw new Error(`not a woff2: ${file}`);
    fs.writeFileSync(`public/fonts/${file}`, buf);
    faces.push({ name: fam.name, weight, file, range });
  }
}
const header = fs.readFileSync("app/fonts.css", "utf8").split("@font-face")[0];
fs.writeFileSync("app/fonts.css", header + faces.map((f) =>
`@font-face {
  font-family: "${f.name}";
  font-style: normal;
  font-weight: ${f.weight};
  font-display: swap;
  src: url("/fonts/${f.file}") format("woff2");
  unicode-range: ${f.range};
}`).join("\n\n") + "\n");
console.log(`wrote ${faces.length} faces`);
