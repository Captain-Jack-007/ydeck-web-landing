# YDeck console redesign — implementation prompt

Paste everything below the line into Claude Code, opened at the root of the YDeck web repo.
Before you start, copy the `redesign-kit/` folder into the repo at `docs/redesign/`.

---

## Role and goal

You are a senior front-end engineer and design-systems lead. Re-implement the signed-in YDeck web
console so it matches the approved mock, using the existing API and data only.

This is a **visual and structural redesign**. Do not change backend behaviour, API contracts, auth
logic, or the public marketing site.

## Reference material (read all of it before writing code)

| File | What it is | How to use it |
|---|---|---|
| `docs/redesign/ydeck-console.html` | **The approved mock.** One self-contained page; open it in a browser. Routes are hash-based (`#home`, `#channels`, `#devices`…). The "Mock states" button (bottom right) switches sample data, role and Instagram states. | The visual and interaction spec. Match layout, hierarchy, copy, states and tokens. Read its `<style>` for exact tokens and component CSS. **Do not copy its demo data or its "Mock states" panel into the product.** |
| `ui-inventory/` (repo root) | Code inventory of the current app: routes, components, endpoints, tokens, gaps. | The map of what exists. Every page in the mock must be wired to the real endpoints listed here. |
| `docs/redesign/logo/svg/` | Logo set: symbol, wordmark (vector, no font needed), lockups, app icons. | Replaces the orange "Y" everywhere in the console and auth screens. |
| `docs/redesign/favicon/` | Pixel-snapped favicons (16/32/48), `favicon.ico`, `favicon.svg`. | Replaces current favicons. |

## Non-negotiable rules

1. **Real data only.** Never ship sample people, conversations, numbers or prices. Every value
   shown must come from an existing hook or endpoint (`useWorkspace`, `useSalesOperatorChannels`,
   `useDevices`, `useBilling`, `AccountProvider`, etc.). If the mock shows something the API cannot
   provide, it belongs to Phase B (see "Planned screens") and stays behind a flag.
2. **No backend or API changes.** Use the client in `src/api/` as it is. If a screen needs data
   that does not exist, stop and list it in the final report.
3. **Keep every existing URL working.** The Desktop app, Meta OAuth and emails link to these routes.
   The new information architecture is a **navigation** change, not a URL change (mapping below).
   `/desktop/pairing`, `/desktop/verify`, `/sales-operator/channels/instagram/return` and
   `/connect/instagram/error` must keep their paths and behaviour exactly.
4. **Do not touch the public site.** `/`, `/waitlist` and legal pages stay as they are, except for
   sharing the new logo component if one is already shared.
5. **Keep the security boundaries.** `tests/workspace-shell.test.ts` asserts the pairing client
   never handles `pairingSecret`, tokens, `postMessage`, `localStorage` or polling, and that
   `DesktopPortalHome` has no hardcoded URLs. These tests must keep passing unchanged.
6. **No internal identifiers in the UI.** No package IDs (`ydeck.sales-operator`,
   `sales.operator.v1`), flag names (`agents.sales_operator.instagram_enabled`) or permission strings
   (`sales_operator.channel.manage`) in user-facing copy. Put them in technical details for support only.
7. **Work in phases, one commit per phase**, on branch `redesign/console`. After each phase run
   typecheck, lint, tests and `next build`; fix failures before moving on.
8. **Ask before deleting** anything outside the console (dead landing components, legacy CSS).
   List it, wait for approval.

## Design system (from the mock — make these the single source of truth)

Replace the console token layer in `app/tokens.css` (System A: Sora + orange `#bd5616`). Keep the
existing `--yd-*` token **names** so current CSS keeps resolving, but change their **values**, and
add the missing tokens. Legacy aliases (`--account-*`, `--settings-*`, `--so-*`, `--portal-*`,
`--workspace-*`) must keep pointing at the `--yd-*` tokens.

**Colour, light (dark values are in the mock's `@media (prefers-color-scheme: dark)` block):**

| Role | Value | Notes |
|---|---|---|
| Brand / primary action | `#2140C9` Grid Blue | hover `#1A33A6` |
| Ink (headings, text) | `#0E1630` | |
| Page background | `#F4F6FB` | |
| Surface (cards, sidebar, top bar) | `#FFFFFF` | |
| Muted text | `#5A6382` | faint `#8A92AE` |
| Lines | `#E3E7F4` | strong `#CBD2E6` |
| Hover / selected | `#F1F4FC` / `#EAEFFD` | |
| Tile Tint (unlit logo tiles, meters) | `#DCE1F7` | decorative only, never for text |
| Status: ok / warn / critical / idle / info | `#137A50` · `#9A5A00` · `#B42318` · `#5A6382` · `#1A33A6` | each with a tinted background in the mock |
| Chart series (two-series stacked bars) | `#2140C9`, `#E0761A` (dark: `#6680F5`, `#C8722A`) | validated for colour-blind separation |

**Type:** Figtree (400/500/600/700/800) for UI, IBM Plex Mono (400/500) for labels, timestamps,
codes. Load via `next/font/google`. Remove Sora from the console. Use only weights that are loaded;
remove the ten unrenderable weights (620, 650 → 600; 680–790 → 700; 850 → 800).

**Scale:** body 14.5px; page title 24px/750; card title 15px/700; labels 11–12px mono uppercase with
letter-spacing. Radii: 9–10px controls, 12px small cards, 14px cards, 999px pills. Spacing on a 4px
grid. Use the mock's shadows (`--shadow`, `--pop`).

**Dark mode:** support it at the token level (`prefers-color-scheme` plus `[data-theme]`), exactly as
in the mock. Components never use literal colours.

**Icons:** keep `lucide-react@1.17.0` for UI icons. It has no brand glyphs, so add small inline SVG
components for Instagram, Telegram, WhatsApp and Messenger (paths are in the mock's `<svg><defs>`).
Stop using `Camera` for Instagram.

## Components (consolidate into one design system)

Build or update these in one place (extend `components/account/ui.tsx` or split it into
`components/ui/*`). Then **replace every duplicate** listed in `ui-inventory/components.md`
("Duplicates and near-duplicates"): status pill ×4, empty state ×3, page title ×4, sidebar ×3,
loading ×5, button ×2 (console only; leave landing `.yd-btn` alone).

| Component | Spec (see the mock for exact CSS) |
|---|---|
| `Button` | variants: primary · secondary · danger · danger-solid · ghost; size sm; `loading`; icon slot. Disabled state must look disabled and carry a reason (`title` + visible helper text where the mock shows one). |
| `StatusPill` | replaces `StatusBadge`. **Fixed tone enum:** ok · warn · crit · idle · info (no free-form strings). Dot + mono label. |
| `NextTag` | dashed "Next" tag for planned features (only used behind the preview flag). |
| `Card`, `CardHeader` | title, optional sub, optional end slot. |
| `PageHeader` | title, description, actions. One component for all pages. |
| `SectionHeader` | small heading row with optional tag and end slot. |
| `Tabs` | link-based tabs (each tab is a route). Used by Billing and Your account. |
| `EmptyState` | icon tile, title, text, action. |
| `Alert` | tones info · warn · crit; title, text, optional action on the right. |
| `ErrorDetails` | always **collapsed** `<details>` with Request ID, error code, time. One pattern everywhere. |
| `Meter` | usage bar with label and `used / limit`; warn colour at ≥90%. |
| `Switch` | accessible `role="switch"` checkbox. |
| `ConfirmDialog` | focus-trapped, Escape closes; optional type-to-confirm word (`REVOKE`, `DELETE`). |
| `Toast` | bottom-centre, polite live region. |
| `Skeleton` | one loading primitive. |
| `Avatar`, `KeyValue`, `DataTable` (horizontal scroll on small screens) | as in mock. |

## App shell (one layout for every signed-in screen)

Replace `ConsoleShell` + `ProductTopBar` + `ConsoleNav`, `SalesOperatorShell` and `SettingsShell`
with **one** `AppShell` used by every authenticated route.

- **Left sidebar (252px):** logo (symbol + vector wordmark) → workspace switcher → grouped nav →
  status footer.
- **Workspace switcher:** current workspace name, plan and role; popover lists workspaces from
  `GET /api/v1/workspaces` and switches with `POST /api/v1/workspaces/{id}/select`.
  "Create workspace" uses the existing `createWorkspace` (currently unused).
- **Nav groups:** see the route map below. Planned items show only when the preview flag is on.
- **Status footer:** Sales Agent status derived from real channel data (On shift · Paused ·
  Needs attention · Not receiving messages · Needs a channel · Not enabled · Status unavailable).
- **Top bar (64px):** small breadcrumb (group name) + page title; search (hidden until there is
  something to search: only with the preview flag); account menu.
- **Account menu:** name, email; Profile · Security (with "N steps" pill when email unverified or no
  password) · Account & data; Language (EN active; RU/UZ disabled until the console is translated);
  Sign out (`POST /api/v1/auth/logout`).
- **Mobile (<960px):** sidebar becomes a drawer opened from a menu button, with scrim, focus trap
  and Escape to close. No horizontal scroll at 390px.
- Every authenticated route uses `RequireAuth`. **Fix:** `/workspace` currently guards itself and
  loses `returnTo`; move it to `RequireAuth`.

## Route map (URLs stay; navigation changes)

| Nav group → item | Route | Source | Notes |
|---|---|---|---|
| Home | `/workspace` | existing hooks | redesigned, see "Pages" |
| Sales Agent → Channels | `/sales-operator/channels` | `…/sales-operator/channels*` | no separate sidebar anymore |
| Sales Agent → Conversations, Leads, Agent setup | new routes, **flagged** | none yet | Phase B |
| Desktop → Overview | `/desktop-portal` | existing | |
| Desktop → Devices | `/settings/devices` | `GET/DELETE /api/v1/account/devices` | moved in nav only |
| Workspace → Agents | `/agents` | `src/lib/agents.ts` + live status | |
| Workspace → Activity log | new route, **flagged** | none yet | Phase B |
| Workspace → Members | `/settings/access` | `GET /api/v1/workspaces/{id}/members` | |
| Workspace → Billing | `/settings/billing`, `/settings/plans`, `/settings/invoices` | billing endpoints | rendered as **3 tabs** of one Billing page |
| Account menu → Profile / Security / Account & data | `/settings/profile`, `/settings/security`, `/settings/account` | account endpoints | rendered as **3 tabs** of "Your account" |
| (removed from nav) | `/integrations` | — | redirect to `/sales-operator/channels` |
| (removed from nav) | Knowledge, Activity "Soon" items, Inbox/Customers/Analytics | — | delete the inert items |
| `/settings` | redirect | — | keep redirect, target `/settings/profile` |

## Pages (match the mock screen by screen)

Open each mock route next to the real page while you work. Copy wording from the mock unless it
describes data you do not have.

**Home `/workspace`** (mock `#home`)
- Greeting + one-line status sentence built from real data.
- **Needs attention** card, from `resolveAttentionItems()`, extended with: channel paused; Desktop
  computer unused ≥21 days; repeat pairings of the same computer (see Devices). Each row: tone icon,
  title, one line of detail, one action. "All clear" empty state.
- **New-workspace checklist** (mock: Mock states → "Your current state") while any step is
  incomplete: Pair YDeck Desktop (devices), Verify email (security summary), Connect a channel
  (channels), Set a password (security summary / auth methods), Invite a teammate (members > 1).
  Progress bar, each step links to where it is done. Hide the card when all are done.
- Right column: **Sales Agent card** (status pill, channels, auto-replies), **YDeck Desktop card**
  (computers, pairings, slides used/limit from `billing.usage`), **Plan and usage** card (meters from
  `billing.usage[]` via existing `formatMetric`).
- "Recent activity", "Sales Agent results" KPIs and the conversations chart are **Phase B**: render
  only with the preview flag. Without it, show the honest empty state from the mock ("Nothing to
  supervise yet"), and only when no channel is connected.

**Channels `/sales-operator/channels`** (mock `#channels`; try every Instagram state in Mock states)
- Header: title, description with workspace name and "New channels start with automated replies off",
  Refresh, Connect Instagram.
- **Connect Instagram is disabled** (with the reason shown) when the entitlement flag is false, the
  user lacks the permission, or the plan's channel limit is reached. Today it stays enabled when
  gated; fix that.
- Plain-language alerts: "Instagram isn't enabled for this workspace yet" (flag off); "You can view
  channels" (no permission). No identifiers.
- Channel card: avatar, name, handle, status pill; facts row (last message in, connected, authorization
  expiry, handoff); inline alert for expiring (≤7 days) / error / paused with the one fixing action;
  actions row: automated-replies switch with explanation, Test connection, Refresh authorization,
  Pause/Resume, Disconnect (ConfirmDialog). All wired to the existing endpoints.
- States: loading skeleton; empty; **load error** as one EmptyState with collapsed ErrorDetails
  (remove the second, expanded error pattern); workspace missing (`channels-recovery`).
- "Coming soon" row for Telegram, WhatsApp, Messenger (dashed cards, not nav items).
- Connect flow: keep `meta/begin` → Meta → `/instagram/return`. Restyle
  `InstagramAssetSelection` as the account picker in the mock (checkbox cards, "already connected"
  disabled). Restyle `/connect/instagram/error` with the new shell styles and remove its separate
  stylesheet.

**Devices `/settings/devices`** (mock `#devices`, best seen in "Your current state")
- Pairing explainer (3 steps) and "Pair a computer" (existing enter-code flow).
- **Group pairings by device name client-side.** Show one row per computer: name, OS · arch, owner,
  last active, version, status. When a computer has more than one pairing: "N pairings" toggle that
  expands a table of pairings (approved, last active, version, revoke), and "Revoke N older", which
  calls `DELETE /api/v1/account/devices/{id}` for each older pairing and keeps the latest. "Revoke"
  on the row revokes all pairings of that computer (type `REVOKE`).
- Card header shows "N computers · M pairings". The count shown on Home and Security must use the
  same computers/pairings logic. Today Home says 7, Devices lists 7 copies of one machine, and
  Security says 0; one shared selector fixes all three.

**Security `/settings/security`** (mock `#security`)
- Summary strip: Email (verified / verify), Password (set / not set), Signed-in browsers (count),
  Desktop computers (shared selector, link to Devices).
- Set/change password form with inline validation (min 10, must match).
- **Group sessions** by browser + OS + location; one row per group with "· N sessions", current
  browser marked, per-group sign out, and "Sign out other browsers" (`revoke-others`, ConfirmDialog).

**Desktop overview `/desktop-portal`** (mock `#desktop`): compact hero with download buttons from real
release data (keep "no hardcoded URLs"), connection pill, 4-step "From source to deck" with current
step from live state, slides meter, capabilities. Remove the dot-grid surface override.

**Agents `/agents`** (mock `#agents`): live agents as lit tiles of the 5×5 grid, planned agents as
outlined tiles; status text from live data as today.

**Members `/settings/access`** (mock `#members`): table of members (name, email, role, status, last
active). Invite and role change: render only if the API supports them; otherwise show them behind
the preview flag with the "Next" tag. Plan-limit alert from `team_members` usage.

**Billing** (mock `#billing`, `#billing/plans`, `#billing/invoices`): one page, three route tabs.
Plan & usage (current plan, status, renewal, meters, payment, Stripe portal, cancel/reactivate when
`availableActions` allows); Change plan (cards from `GET /api/v1/plans`, real prices, confirm dialog,
`change-plan`); Invoices (`Page<PublicInvoice>`, PDF/hosted links, empty state). Owner-only actions
disabled for others, with a reason.

**Your account** (mock `#profile`, `#security`, `#account`): one header, three route tabs. Account &
data: request-copy only if an endpoint exists; delete account with `DELETE` type-to-confirm,
scheduled-deletion banner with "Cancel deletion" (`/api/v1/account/deletion/cancel`).

**Auth `/auth/*` and `/desktop/pairing`** (mock: account menu → Sign out): restyle `AuthShell` as the
mock's sign-in card (dark ink art panel with the reversed logo and tile mark, white form panel).
Same logic, endpoints and copy structure. Apply to sign-in, sign-up, verify, forgot/reset, resend,
and the pairing approve/deny screen.

## Planned screens (Phase B, behind a flag)

Add `NEXT_PUBLIC_CONSOLE_PREVIEW` (default **off**). When on, the nav shows Conversations, Leads,
Agent setup and Activity log with the "Next" tag, and each route renders the mock's layout with the
"Planned screen" banner and an **empty state** (no fake data). Build these only as layout shells and
empty states, so the real implementation can drop data in later. When the flag is off, these
routes return `notFound()`.

## Copy rules

- One name per thing: **Sales Agent** (the worker); Sales Operator is not shown as a separate
  product name in the console. The signed-in area is "workspace".
- Verbs: channels → **Disconnect** / **Pause**; devices and sessions → **Revoke** / **Sign out**.
- Sentence case, short sentences, no internal IDs, errors say what happened and what to do.
- Wrap all new console strings in a single `t()` helper backed by an English dictionary
  (`lib/console-strings.ts`) so RU/UZ can be added later. Do **not** translate now.

## Phases (one commit each; stop and report after each)

0. **Baseline.** Branch, install, run tests and build, capture screenshots of current console pages
   (1440px and 390px) into `docs/redesign/before/`.
1. **Tokens and fonts.** New values in `app/tokens.css`, Figtree + Plex Mono, dark mode, weight
   cleanup. Replace hex literals in console CSS (`account.css`, `workspace.css`, `desktop-portal.css`,
   `sales-operator.css`, `settings-production.css`, `console.css`) with tokens. Report the count before
   and after (inventory says 410 distinct literals).
2. **Logo and favicons.** New `Logo` component (symbol + vector wordmark from `docs/redesign/logo`),
   favicons in `app/`, remove the orange Y from the console and auth.
3. **Components.** Build the design-system components, then replace duplicates.
4. **AppShell and navigation.** One shell, sidebar, switcher, account menu, mobile drawer, route
   map, redirects, `RequireAuth` on `/workspace`.
5. **Pages.** Home → Channels (+ connect flow, error page) → Devices → Security → Desktop →
   Agents → Members → Billing → Your account. Shared computers/pairings selector.
6. **Auth and pairing restyle.**
7. **Planned screens behind the flag.**
8. **Clean-up proposal.** List dead code from `ui-inventory/gaps.md` (unused `components/ydeck/*`,
   261 `.agent-*` rules, unused `initialReportTemplates` prop) and wait for approval before deleting.

## Verification (do this, don't describe it)

After phases 4–7, run the app and, for every page in the route map, capture screenshots at
1440×900 and 390×844, in light and dark, into `docs/redesign/after/`. Compare each with the same
mock route and fix differences in layout, spacing, hierarchy and copy. Check:

- [ ] No horizontal scroll at 390px on any page.
- [ ] Keyboard: every control reachable, visible focus, dialogs trap focus, Escape closes.
- [ ] Text contrast ≥4.5:1 in both themes (Grid Blue on white is 8.0:1; never put text in Tile Tint).
- [ ] Gated actions are disabled with a visible reason.
- [ ] Only one error pattern (collapsed details) anywhere.
- [ ] No internal identifiers in rendered text (`grep` the build output for `sales.operator.v1`,
      `ydeck.sales-operator`, `instagram_enabled`, `channel.manage`).
- [ ] Device counts identical on Home, Devices and Security.
- [ ] Existing tests pass; new components have tests for states and accessibility roles.
- [ ] `next build` passes with no type errors.
- [ ] With the preview flag off, no fake data and no Phase B routes are reachable.

## Final report

Write `docs/redesign/REPORT.md`:
1. What changed, per phase, with commit hashes.
2. Before/after screenshot pairs per page.
3. Mock elements not implemented and why: missing API, needs product decision, or deferred.
4. API gaps found: data the mock needs that the backend does not provide (expected: Conversation,
   Lead, Activity entities; member invite/role change; data export).
5. Remaining token literals and duplicates, with file paths.
6. Open questions for the product team.
