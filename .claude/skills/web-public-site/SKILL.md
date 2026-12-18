---
name: web-public-site
description: Child skill of ydeck-web. Use for the public YDeck website - landing page sections, waitlist form and API route, legal pages, SEO metadata, public copy and its translations.
---

# Public site (child of ydeck-web)

## Where things live

- Landing: `app/page.tsx`, `components/HomePageClient.tsx`, `components/ydeck/*`, styles in `app/landing.css`, `app/ydeck.css`, `app/tokens.css`.
- Waitlist: `app/waitlist`, `components/WaitlistForm.tsx`, `components/WaitlistModal.tsx`, `app/api/waitlist/route.ts`, Supabase RLS in `supabase/waitlist-rls.sql`.
- Legal: `app/privacy`, `app/security`, `app/terms`, `app/data-deletion`.
- Copy and languages: `lib/i18n.ts`, `src/i18n/dictionaries`; Uzbek has Latin/Cyrillic handling in `src/i18n/uzbek-script.ts`.

## Rules

- Use the `impeccable` skill for design decisions; keep tokens in `app/tokens.css`.
- Every new string goes into every dictionary; run `npm run i18n:review` and the i18n tests.
- Do not invent product claims, customer names, metrics or awards. Use only what the owner has approved.
- Waitlist route: validate input, keep the CORS origin allow-list and the Supabase RLS policy. The route uses the server-only `SUPABASE_SERVICE_ROLE_KEY`; it must never be imported into client code or renamed to `NEXT_PUBLIC_*`. The route has no rate limiting today; adding it is a separate task to propose, not to slip in.
- Check mobile and desktop widths; keep contrast tests passing (`tests/contrast.test.ts`).

## Done means

Tests pass (`web-tests`), and you report the widths and languages you looked at.
