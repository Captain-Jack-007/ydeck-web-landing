# Console redesign — implementation report

Branch `redesign/console`. The approved mock is `docs/redesign/ydeck-console.html`;
screenshots of the implementation are in `docs/redesign/after/` and of the mock
in `docs/redesign/mock/`, with matching filenames so each pair opens side by side.

---

## 1. What changed

**One shell.** Workspace, Sales Agent and Settings each brought their own
chrome — three sidebars, two top bars, three sets of page headers. `AppShell`
is now the only layout: sidebar with workspace switcher, grouped navigation and
agent status; a top bar with breadcrumb, title and account menu. Sections pass
content and nothing else. `SettingsShell` had still been building a full sidebar
with its own mobile drawer and focus trap that `ConsoleShell` had already
stopped rendering; that is deleted.

**One design system.** `components/ui` holds nineteen primitives with no literal
colours. Settings' parallel `account-*` set — its own button, card, badge, empty
state, dialog and form field — is now wrappers over those primitives, keeping
the call signatures the eight Settings pages already use. That is the concrete
reason the three surfaces looked like three products.

**One palette.** `app/tokens.css` is the only place a colour is declared, with a
legacy alias block mapping the old `--account-*`, `--settings-*`, `--so-*`,
`--portal-*` and `--workspace-*` names onto it, so roughly 400 usage sites
re-themed without edits.

**Home rebuilt** against the mock, with its own derivation layer
(`src/lib/home-model.ts`). Detailed in `docs/redesign/HOME-COMPARISON.md`.

**Navigation by subject, not by screen.** "Your account" was three sidebar
entries and "Billing" three more — six items for two subjects. Each is now one
entry with tabs.

**Typography.** Figtree is the 300–900 variable face, so the design's 650 and
750 weights render instead of snapping to 700/800 under CSS font matching. Two
files at 30 KB replace ten at 160 KB. It is self-hosted because
`next/font/google` fetches at build time and failed on this network, silently
falling back to system fonts.

---

## 2. Correctness fixes

The redesign surfaced several places where the console was reporting things that
were not true. These are behaviour changes, not styling.

| What it showed | What was wrong | Now |
| --- | --- | --- |
| "Connect a customer channel ✓" with no channel | Counted every channel record; the Sales Agent card counted connected ones | Both read one derivation; a step passes only on positive evidence |
| 7 Desktop devices for one laptop | Each pairing listed as a separate machine | One row per computer, repeat pairings behind a disclosure |
| "76 active sessions" | A session is created per sign-in, not per browser | Grouped per browser; never merged across browser, platform or place |
| "Sales Agent is handling every conversation" during an outage | The sentence and its evidence were in separate branches | The claim is unreachable without a connected, fault-free channel |
| "Automated replies: Off" with no channels | Nothing for replies to be off *for* | "—" |
| Billing stuck on skeletons | See §3 | Resolves |

A step whose source has not loaded stays **pending**, never done. Showing a green
check that cannot be justified is worse than showing a step the user has already
finished.

---

## 3. The bug worth reading about

The workspace provider could strand itself for an entire session.

Its load effect shared a request-id counter, and a run that took the
unauthenticated early return still consumed an id. So an in-flight authenticated
fetch was discarded when it landed, while no replacement had been started. The
workspace then stayed `null` for the rest of the session — and because billing,
channels and members are workspace-scoped, **those endpoints were never
requested at all**. The sidebar read "Workspace", the agent pill stayed on
"Checking", and Billing sat on skeletons forever.

A probe made the shape unambiguous: `/api/v1/workspaces/current` returned a
valid 200, and `/api/v1/workspaces`, `/billing` and `/sales-operator/channels`
were never requested.

Cancellation is now per-run effect cleanup, so whatever cancels a run is the
same thing that starts its replacement. The two cannot come apart.

This was pre-existing and affects production.

---

## 4. Accessibility

`tests/contrast.test.ts` computes fifteen foreground/background pairs from
`tokens.css` in both themes on every run. Two real failures were found and
fixed, neither visible to review:

- **`--yd-line-control` was 1.51:1** on a card. It draws the border of every
  input, select and checkbox — exactly what WCAG 1.4.11 covers at 3:1. Now
  3.47 / 3.21 / 3.02 across card, page and sunken surfaces.
- **Focus rings used the brand fill**, which is 2.13:1 on the dark surface. For
  a keyboard user that ring is the only indication of position on the page. A
  `--yd-focus` token is now redefined per theme: 7.95 light, 8.13 dark.

Also: status pills are sentence case rather than uppercase (legibility at
11.5px, and uppercasing made every state read as an alarm); the idle pill dot is
a hollow ring so "nothing is happening" is not a lit state; destructive dialogs
keep their focus trap, Escape handling and type-to-confirm; every animation has
a `prefers-reduced-motion` alternative.

---

## 5. Responsiveness

Verified at 1440×900 and 390×844 in both themes. The two-column Home grid
collapses at 1200px; the three product figures wrap to two columns at 680px,
matching the mock's own breakpoint; the sidebar becomes a drawer with a scrim
below 960px. The capture asserts no horizontal overflow on every screenshot.

Fixed along the way: the top bar shrinking into the sidebar column at ≤1020px,
and a dead empty column between 760 and 1020px where Settings hid its sidebar at
one breakpoint and the shell reflowed at another.

---

## 6. What is deliberately absent

The mock shows a working workspace with conversation data. The API has no
endpoint for conversations, agent runs, activity or knowledge sources, so the
following are **not** implemented rather than filled with plausible numbers:
the waiting-customer list, "Sales Agent results" KPIs, the conversations-per-day
chart, the date-range selector, the "Waiting" figure (shown as "—"), and
top-bar search.

The four planned screens — Conversations, Leads, Agent setup, Activity log —
exist behind `NEXT_PUBLIC_CONSOLE_PREVIEW`. Each names the endpoint it is
waiting on and renders no example rows. Without the flag the route 404s, so a
link that escapes into a released build fails loudly rather than showing what
looks like a broken feature.

---

## 7. Verification

```
npm run typecheck     # clean
npm test              # 150 passing
npm run build         # clean

# Screenshots. next start serves the build from launch, so rebuild first.
npm run build && npx next start -p 3005
npx tsx tests/visual/capture.ts --out docs/redesign/after
npx tsx tests/visual/capture-mock.ts --out docs/redesign/mock
```

The harness intercepts `**/api/v1/**` with `page.route()` — no account, no
database writes. Interception must stay that narrow: a broader pattern routes
RSC payloads through Playwright and leaves the app stuck loading.

Fixtures and interception live only under `tests/`. Nothing in `app/`,
`components/` or `src/` imports them, and the production bundle contains none of
their strings.

**Harness traps worth knowing**, each of which produced a confidently wrong
result at least once here:

- `next start` serves the build from launch — rebuilding under a running server
  replaces the chunks it is serving. Restart after every build.
- A dead server produced a Chrome error page on every screenshot and the harness
  called it a clean pass. It now checks the app actually rendered, and separately
  flags mid-load captures.
- Killing a capture leaves orphaned Chrome processes. Sixty-seven of them
  saturated the machine and made the app look pathologically slow.
- Dev mode is not deterministic; the harness must run against `next start`.

---

## 8. Risks and things to watch

- **Settings pages were restyled, not rewritten.** Their primitives changed
  shape underneath them. The pages typecheck, build and screenshot correctly,
  but each one deserves a click-through before release — particularly the
  destructive flows (revoke all devices, delete account), which were verified by
  reading rather than by executing.
- **Metric names are matched, not hard-coded.** Home's three meters find billing
  usage rows by substring ("slide", "member", "channel"). A renamed metric
  degrades to a real count with no ceiling rather than a wrong one, but it would
  stop showing a limit.
- **A member count request was added to Home.** There is no members provider, so
  it calls the same endpoint the Members page uses.
- **`13.250.219.2:43795`** — the local API holds ~30 connections to a public AWS
  Singapore address despite a local `mongod`. Unresolved; outside this work.
- **No ESLint in the repo.** The gate is typecheck, tests and build.

---

## 9. Proposed deletions — not done, awaiting approval

424 dead CSS rule blocks (~2,800 lines) were removed as part of the component
migration; every class rendered anywhere in the app was checked against the
remaining stylesheets first. The following are **left in place** because they
are outside the console and need your word:

| Path | Why it is a candidate | Risk |
| --- | --- | --- |
| `app/workspace.css` | Styled the old chrome-light Home; `HomeView` uses `shell.css` and `ui.css` | Low — check nothing on `/desktop-portal` reads it |
| `app/console.css` | Largely superseded by `shell.css` | Medium — still referenced by Agents and Integrations |
| `components/console/ConsoleShell.tsx` | A pass-through to `AppShell` that ignores its props | Low — but several routes still import it |
| `app/account.css` auth block | Only `/auth/*` and `/desktop/*` use it now | Medium — those screens are the sign-in path |

Nothing here was deleted. Say the word and I will, one commit each, with
screenshots before and after.
