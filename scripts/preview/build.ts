/**
 * Build a static, offline preview of the signed-in console with sample data.
 *
 *   npx tsx scripts/preview/build.ts            # features as in production
 *   npx tsx scripts/preview/build.ts --dev      # features as in .env.development
 *
 * Writes index.html to $PREVIEW_OUT, or to ydeck-console-preview in the
 * system temp folder: one file, scripts, styles and fonts
 * inlined, that opens in any browser with no server. Open it and use the
 * "Sample state" menu in the corner; the route is the name after "#", with
 * "--" for "/": index.html#sales-operator, index.html#settings--billing.
 *
 * Development only. Nothing here is part of `next build`, and the output lands
 * outside the repository. Sample data comes from tests/visual/fixtures, which
 * holds made-up people and numbers only.
 */
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { resolveFeatures } from "../../src/lib/features";

const here = __dirname;
const root = resolve(here, "../..");
// Outside the repository by default, so nothing built here can be committed by accident.
const out = process.env.PREVIEW_OUT ? resolve(process.env.PREVIEW_OUT) : join(tmpdir(), "ydeck-console-preview");
const dev = process.argv.includes("--dev");

function envFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, "utf8").split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
  );
}

const features = resolveFeatures(dev ? envFile(join(root, ".env.development")) : {});

async function js(): Promise<string> {
  const result = await build({
    entryPoints: [join(here, "entry.tsx")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2022",
    jsx: "automatic",
    minify: true,
    legalComments: "none",
    tsconfig: join(root, "tsconfig.json"),
    alias: {
      "next/link": join(here, "stubs/next-link.tsx"),
      "next/navigation": join(here, "stubs/next-navigation.ts"),
    },
    loader: { ".css": "empty", ".png": "dataurl", ".svg": "dataurl", ".jpg": "dataurl" },
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_YDECK_API_BASE_URL": '"https://preview.invalid"',
      "process.env.NEXT_PUBLIC_CONSOLE_PREVIEW": '"1"',
      PREVIEW_FEATURES: JSON.stringify(features),
      "process.env": "{}",
    },
    logLevel: "warning",
  });
  return result.outputFiles[0].text;
}

async function css(): Promise<string> {
  const entry = [
    "fonts.css", "globals.css", "account.css", "workspace.css", "desktop-portal.css",
    "sales-operator/sales-operator.css", "settings/settings-production.css",
  ].map((file) => `@import "./${file}";`).join("\n");
  const from = join(root, "app/__preview.css");
  const result = await postcss([tailwind({ base: root })]).process(entry, { from });
  return result.css
    // The legal pages' webfonts; the console does not use them and the preview is offline.
    .replace(/@import\s+url\(["']?https:\/\/fonts\.googleapis\.com[^)]*\)\s*;?/g, "")
    // Inline files from public/ (fonts, brand images) so the page needs no server.
    .replace(/url\((["']?)(\/[^)"']+)\1\)/g, (match, _q, path: string) => {
      const file = join(root, "public", path.split("?")[0]);
      if (!existsSync(file)) return match;
      const type = file.endsWith(".woff2") ? "font/woff2" : file.endsWith(".svg") ? "image/svg+xml" : file.endsWith(".png") ? "image/png" : "application/octet-stream";
      return `url("data:${type};base64,${readFileSync(file).toString("base64")}")`;
    });
}

async function main() {
const [script, style] = await Promise.all([js(), css()]);
const safeScript = script.replace(/<\/script/gi, "<\\/script");
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>YDeck console preview (sample data)</title>
<style>${style}</style>
</head>
<body>
<div id="root"></div>
<script>${safeScript}</script>
</body>
</html>
`;
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "index.html"), html);
console.log(`Wrote ${join(out, "index.html")} (${Math.round(html.length / 1024)} KB, features: ${dev ? "development" : "production"})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
