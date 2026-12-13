# `/` — public landing

**Files:** `app/page.tsx` → `HomePageClient` → `components/ydeck/YDeckPage.tsx`;
copy `components/ydeck/landingCopy.ts`; brand `BrandLockup.tsx`; styles `app/landing.css`
**Access:** public. **Evidence:** **[observed]** — `screenshots/landing__default.png`

**Fully translated EN/RU/UZ.** Locale resolves from `?lang=`, then `detectServerLocale()`;
changing it writes back to the URL via `history.replaceState`.

## Sections, top to bottom
Header (logo + wordmark "ydeck"; nav Product · How it works · Agents · Pricing; EN/RU/UZ selector;
Sign in; "Try Sales Agent"; mobile menu button) · Hero (eyebrow "AI AGENT WORKSPACE FOR COMPANIES",
H1 "Your AI team. / One company workspace.", CTAs, note "Instagram beta available") ·
**Illustrative Sales Operator demo** (interactive, local only) · Foundation strip ·
How it works (3 stages) · Company workspace overview (4 columns) · Sales Agent / Sales Operator
panels · Channels (Instagram beta; Telegram, WhatsApp, Messenger "Coming soon") ·
Company knowledge · Human control (dark) · Team use cases · Agent catalog + roadmap ·
Getting started (4 steps) · Pricing & enterprise rollout · FAQ (6 `<details>`) · Final CTA · Footer.

## Demo functions — all local
"Take over" → "Human in control", agent paused, reply field appears · sending appends to the sample
conversation only · "Reset demo" restores · automation toggle. **Nothing is transmitted**; the reply
field never calls an API. Takeover always overrides the automation toggle.

## Production destinations
`/sales-operator/channels` (or `/workspace` when authenticated) · `/auth/sign-in` ·
`mailto:admin@globance.co` · legal routes.

## Tokens
Uses the **landing** palette (Grid Blue `#2140c9`, Ink `#0e1630`, Tile Tint `#dce1f7`) and
**Figtree** — different from the console.
