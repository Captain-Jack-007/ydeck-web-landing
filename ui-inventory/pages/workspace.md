# `/workspace` — console Home

| | |
|---|---|
| **Files** | `app/workspace/page.tsx` → `components/workspace/ProductWorkspace.tsx` → `WorkspaceDashboard.tsx` |
| **Layout** | `ConsoleShell` with **no sidebar** (`console-shell--flush`) |
| **Access** | Authenticated. Guards itself via `router.replace("/auth/sign-in")` — **not** `RequireAuth`, so `returnTo` is lost (observed). |
| **Purpose** | Orient the team: what the workspace contains and what needs attention. |
| **Primary action** | Act on "Needs attention", or Connect a channel. |
| **Evidence** | [code] + my own mocked render. Not observed with real data. |

## Sections
1. **Page header** — greeting "Good morning/afternoon/evening, {firstName}" (time-of-day, resolved after mount to avoid hydration mismatch); description "Here's what's happening in {workspace name}."; actions **"Connect a channel"** (primary) · **"Pair Desktop"** · **"Browse agents"**.
2. **Metrics** (`MetricCard` ×4) — "Connected channels" · "Desktop devices" · "Agents in workspace" (static count) · "Needs attention". Each links somewhere except the last. Loading shows a skeleton bar.
3. **Needs attention** — rendered only when non-empty. Rows from `resolveAttentionItems()`: channel error, authorization expiring within 7 days, no channels connected, Instagram not entitled, Desktop device needs review. Tones: `warning` (real fault) vs `info` (routine setup), different icon per tone.
4. **Your agents** — `AgentCard` for available agents; link "All agents →".
5. **Recent activity** — permanent `EmptyState`: "No activity yet" / "Once your agents start handling work, a record of what they did will appear here." **No endpoint exists.**
6. **Plan and usage** — plan name from billing; usage rows `used / limit` from `billing.usage[]`; link "Billing details →".

## Functions
Navigation only. No mutations. All figures derive from `useSalesOperatorChannels`, `useDevices`, `useBilling`, `useWorkspace`.

## States
Loading (per-card skeleton) · attention list empty (section hidden) · activity always empty · usage empty ("No usage recorded for this billing period.") · billing unavailable ("Unavailable").

## Copy
Hardcoded English.

## Responsive
Metrics `auto-fit minmax(190px)`; agent grid `minmax(320px)`; activity/usage split collapses at 1080px; page padding 32px → 16px at 640px.
