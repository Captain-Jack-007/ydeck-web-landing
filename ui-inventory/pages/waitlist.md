# `/waitlist`

**Files:** `app/waitlist/page.tsx` → `WaitlistPageClient` → `WaitlistForm` · **Access:** public
**Purpose:** reporting-audit intake (design-partner pilot) · **Primary action:** Request Reporting Audit
**Evidence:** **[observed]** — `screenshots/waitlist__default.png`

**The only screen in the app that is fully translated (EN/RU/UZ)** via `lib/i18n.ts`.

Multi-step form with a progress indicator. Fields: Full name, Work email, Company, Role,
Preferred contact, Recurring report workflow (select), Final report format (select),
Reporting frequency (select). Navigation: "Continue" / "Back" / "Request Reporting Audit".

**Function:** `POST /api/waitlist` → Supabase. **The only Next.js route handler in the app.**
States: per-step · submitting ("Sending...") · success ("Request Received" + confirmation copy) ·
duplicate email · generic error.

> Content note: this screen describes a reporting-audit product, not the AI agent workspace the rest
> of the app describes.
