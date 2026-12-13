# `/agents`

| | |
|---|---|
| **Files** | `app/agents/page.tsx` → `components/console/AgentsPage.tsx`; `AgentCard.tsx`; catalogue `src/lib/agents.ts` |
| **Layout** | `app/agents/layout.tsx` → `RequireAuth` → `ConsoleShell`, no sidebar |
| **Access** | Authenticated. |
| **Purpose** | Show which agents exist in the workspace and their live state. |
| **Primary action** | Open Sales Operator. |
| **Evidence** | [code] + my own mocked render. |

## Sections
1. **Page header** — "Agents" / "Agents run inside your workspace, using the channels and material you connect to them."
2. **"In your workspace"** — `AgentCard` for each available agent:
   - **Sales Operator** → `/sales-operator/channels`. Status from live channel data: "Active" (+ "N channels · automated replies on for N"), "Needs setup" ("No customer channels connected yet"), "Needs attention" ("N of N channels need a check"), "Checking", "Status unavailable".
   - **YDeck Desktop** → `/desktop-portal`. Status from device data: "Connected" (+ "N devices paired"), "Not paired", "Needs attention", "Checking", "Status unavailable".
3. **"Planned"** — "Not available yet. These appear here when they are ready to use." Cards for **Report Agent**, **Company Intelligence**, **Finance Agent**, **Operations Agent**, each badged "Coming soon", rendered as `<article>` not `<a>` — no destination.

## Functions
Navigation only.

## States
Per-card: active · attention · setup · neutral. Status is conveyed by badge **text** as well as colour.

## Copy
Hardcoded English. Agent names and descriptions live in `src/lib/agents.ts`.
