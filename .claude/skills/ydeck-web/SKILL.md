---
name: ydeck-web
description: Parent skill for ydeck-web-landing, the Next.js 16 / React 19 app that serves the public YDeck site and the signed-in web console, deployed on Vercel from main. Use first for any task in this repo; it plans the work and hands it to web-public-site, web-console, web-tests and ydeck-security-review.
---

# YDeck web: landing and console (parent)

**This repository is public.** Anything committed here, including PR text, can be read by anyone.

## What this repo is

- Next.js 16 app router (`app/`), React 19, Tailwind 4, Supabase client for the waitlist (`lib/supabase.ts`, `supabase/waitlist-rls.sql`).
- Public site: `app/page.tsx`, `components/ydeck/*`, `app/privacy|security|terms|data-deletion`, `app/waitlist`, `app/api/waitlist/route.ts`.
- Signed-in console: `app/workspace`, `app/settings`, `app/desktop*`, `app/sales-operator`, `app/agents`, `app/activity`, `app/integrations`, `app/connect`; API client in `src/api/` (talks to the main cloud server at `NEXT_PUBLIC_YDECK_API_BASE_URL`), state in `src/providers/`, helpers in `src/lib/`, i18n in `src/i18n/` and `lib/i18n.ts`.
- No page switches: every finished page always shows; navigation hides pages only by server permission (`components/console/nav.ts`).
- Integration docs at the root: `frontend-*-integration.md`, `desktop-*.md`, `workspaces-rbac-frontend-integration.md`.
- Design skill already in the repo: `.claude/skills/impeccable` (use it for visual design and polish).

## Run and verify

```bash
npm install
npm run dev          # :3005
npm test             # node test runner over tests/*.test.ts and tests/visual/*.test.ts
npm run typecheck
npm run build
```

## Your team

| Child skill | Hand it work when |
|---|---|
| `web-public-site` | Landing page, marketing sections, waitlist, legal pages, SEO, translations of public copy |
| `web-console` | Signed-in console: auth, workspaces, settings, billing, credits, devices and desktop pairing, Sales Operator, Agent setup, activity |
| `web-tests` | Unit, smoke and visual tests, typecheck and build |
| `ydeck-security-review` | Before every PR, and always before merge, because `main` deploys to production on Vercel |
| `web-ui-lead` | How the console looks or feels: redesign, polish, layout, new screens, visual bugs. It leads its own team: `web-ui-system` (tokens and shared CSS), `web-ui-review` (screenshots and layout critique), `web-ui-a11y-copy` (accessibility and words) |

## How you work

1. Keep the task's scope. If the console needs a server field or route that does not exist, stop and report it to the lead; the cloud server changes first.
2. Hand implementation to the matching child skill. Any console change that alters what a screen looks like also goes through `web-ui-lead`.
3. Finish with `web-tests` and `ydeck-security-review`.
4. Branch, commit only task files, open a PR, do not merge. Merging to `main` deploys to production.
5. Report: files changed, commands with results, screenshots taken (not committed), any server dependency.

## Stop and ask the owner when

- a change affects billing, sign-in or device pairing flows;
- a page would show before the live server serves its routes;
- legal pages (privacy, terms, data deletion) would change.
