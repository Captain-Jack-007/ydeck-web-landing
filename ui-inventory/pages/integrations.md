# `/integrations`

| | |
|---|---|
| **Files** | `app/integrations/page.tsx` → `components/console/IntegrationsPage.tsx` |
| **Layout** | `RequireAuth` → `ConsoleShell`, no sidebar |
| **Access** | Authenticated. |
| **Purpose** | Show external systems connected to the workspace. |
| **Primary action** | Reach channel or device management. |
| **Evidence** | **[code] only — never rendered.** |

## Sections
1. **Page header** — "Integrations" / "The external systems connected to this workspace."
2. **Customer channels** — "Business messaging accounts that Sales Operator can use." Action link "Manage channels →" → `/sales-operator/channels`.
   - Loading: "Loading connected channels…"
   - Empty: `EmptyState` "No channels connected yet" + "Connect a channel" button
   - List: provider icon, account name, provider + linked business, `StatusBadge` (Connected / Needs attention / raw status title-cased)
3. **Desktop devices** — "Computers authorized to run YDeck Desktop with this account." Action link "Manage devices →" → `/settings/devices`.
   - Loading: "Checking Desktop devices…"
   - Empty: `EmptyState` "No Desktop device paired" + "Pair a device"
   - Present: one summary row from `getDesktopConnectionSummary`

## Functions
Navigation only. Reads `useSalesOperatorChannels` and `useDevices`.

## Copy
Hardcoded English.
