# Gaps

Factual observations only.

## Not observed — needs a logged-in session

No authenticated screen in this app has been seen running. These need capture before the inventory
is complete:

`/workspace` · `/agents` · `/integrations` · `/desktop-portal` · `/sales-operator/channels`
(connected, empty, error, asset-selection, disconnect-confirm states) ·
`/sales-operator/channels/instagram/return` · `/settings/profile` · `/settings/security` ·
`/settings/devices` · `/settings/access` · `/settings/billing` · `/settings/plans` ·
`/settings/invoices` · `/settings/account` · `/desktop/pairing` (authenticated) ·
`/desktop/verify` · the account dropdown · the plan popover · the Settings mobile drawer ·
every confirmation dialog.

## UI with no backend

| Surface | Detail |
|---|---|
| "Recent activity" on `/workspace` | Permanent empty state. No activity/runs endpoint exists in `src/api/`. |
| Knowledge (top nav) | Inert. No route, no endpoint, no entity. |
| Activity (top nav) | Inert. As above. |
| Inbox · Customers · Analytics (Sales Operator sidebar) | Inert list items. No routes. |
| Planned agents on `/agents` | Report, Company Intelligence, Finance, Operations — client-side constants in `src/lib/agents.ts`. No server entity. |

## Backend with no UI

| Capability | Detail |
|---|---|
| `report_intelligence_*` plan flags (~20, incl. `_1c`, `_sap`) | Present in the plan catalogue returned by `/api/v1/plans`. Nothing in the web app reads or renders them. |
| `GET /sales-operator/overview` · `/runtime` · `/configuration` | Called by `reloadSalesOperatorDependents()` after mutations, but the responses are discarded — `Promise.allSettled` with no consumer. |
| `createWorkspace` · `updateWorkspace` | Exported from `src/api/workspace`; no UI calls them. |
| `listWorkspaceMembers` | Exported; `/settings/access` not verified to use it. |
| Report templates API | `src/api/report-templates/` is consumed only by the public landing payload, not the console. |

## Dead code

- `components/ydeck/sections/` — 7 components, imported by nothing
- `components/ydeck/components/` — 6 components (`DeckCommandCenter`, `Navbar`, `ParticleCanvas`,
  `TypingPrompt`, `Motion`, `HeroBackground`), imported by nothing
- `components/ydeck/i18n/localeContent.tsx` — 739 lines, landing-page content from a previous
  reporting-era product narrative
- 261 `.agent-*` CSS rules in `app/ydeck.css` matching no element
- `initialReportTemplates` is still threaded from `app/page.tsx` → `HomePageClient` → `YDeckPage`
  and is no longer read

## Localisation

**The console has no localisation at all.** `translations` from `lib/i18n.ts` is imported by exactly
three files: `WaitlistForm`, `WaitlistModal`, `WaitlistPageClient`. No component under
`components/console/`, `components/workspace/`, `components/sales-operator/` or
`components/account/` imports any i18n.

Consequence: the public site ships EN/RU/UZ, and a visitor who selects Russian or Uzbek signs in to
a hard-coded English product. Every console string listed in `pages/` is hardcoded.

## Inconsistent behaviour

| Observation | Detail |
|---|---|
| `returnTo` is lost on `/workspace` | **Observed.** Every `RequireAuth` route redirects to `/auth/sign-in?returnTo=<path>`. `/workspace` redirects to `/auth/sign-in` with no query, because it guards itself inside `ProductWorkspace` with `router.replace()` instead of using `RequireAuth`. |
| Two error patterns on one screen | **Observed in production screenshot.** `/sales-operator/channels` can show a capability `Alert` with its technical details **expanded**, and below it an `EmptyState` error with technical details **collapsed**. |
| Primary action stays enabled when gated | **Observed in production screenshot.** "Connect Instagram" renders at full strength while the capability alert says the feature is not enabled. |

## Naming inconsistencies

| Concept | Names used |
|---|---|
| The agent | "Sales Agent" (worker display name), "Sales Operator" (package display name), `sales.operator.v1`, `ydeck.sales-operator` — package IDs are visible in the Sales Operator sidebar |
| The authenticated area | "workspace" (`/workspace`, nav label "Home"), "console" (account menu previously), "Workspace" (`ConsoleShell` nav group) |
| Channel disconnection | "Disconnect" (card action) vs "revoke" (devices) vs "Pause" (temporary) |
| Device removal | "Revoke" (devices) vs "Disconnect" (channels) — same user intent, two verbs |
| Automated replies | "Automated replies" (channel card) vs "automated reply controls" (marketing copy) |

## Duplicated patterns

See `components.md` → "Duplicates and near-duplicates": 6 jobs with 2–5 implementations each
(status pill, empty state, page title, sidebar, loading, button).

## Token-level duplication

See `tokens.md`: 78 font sizes, 14 font weights (10 unrenderable), 13 radii, 33 shadows,
410 colour literals bypassing the token layer, two unrelated palettes.
