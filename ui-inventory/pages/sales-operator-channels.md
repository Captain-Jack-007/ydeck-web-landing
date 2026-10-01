# `/sales-operator/channels`

The most functionally dense screen in the product.

| | |
|---|---|
| **Route** | `/sales-operator/channels` |
| **Files** | `app/sales-operator/channels/page.tsx` → `components/sales-operator/ChannelsPage.tsx`; card in `ChannelConnectionCard.tsx` |
| **Layout** | `app/sales-operator/layout.tsx` → `RequireAuth` → `SalesOperatorShell` → `ConsoleShell` |
| **Access** | Authenticated. Connect/manage additionally gated by permission `sales_operator.channel.manage` **and** flag `agents.sales_operator.instagram_enabled`. |
| **Purpose** | Connect and supervise the business messaging accounts the Sales Agent handles. |
| **Primary action** | Connect Instagram. |
| **Evidence** | **[observed]** in one production screenshot, in a failed state. All other states **[code]**. |

## Entry points
Top nav → Agents → Sales Operator card · `/integrations` → "Manage channels" ·
`/workspace` → "Connect a channel" and attention rows · direct URL · OAuth return.

## Exits
Sidebar "← Agents" → `/agents` · sidebar footer "Workspace access" → `/settings/access` ·
"Connect Instagram" → Meta hosted authorization · top-bar nav.

## Sections, top to bottom

### 1. Sidebar (`SalesOperatorShell`)
- Back link: **"← Agents"**
- Identity block: small `ydeck.sales-operator`, bold **"Sales Operator"**
- Worker block: small `sales.operator.v1`, bold **"Sales Agent"**
- Section title **"Channels"** with a chevron icon
- Links: **"All channels"** (active) · **"Instagram"** · **"Facebook Messenger"** · **"Telegram"**
  — the latter three are hash anchors (`#instagram`, `#facebook`, `#telegram`) to the same page
- Section title **"Coming soon"** with inert items: **"Inbox"**, **"Customers"**, **"Analytics"**
- Footer: **"Active workspace"**, workspace name, link **"Workspace access"**

Package identifiers (`ydeck.sales-operator`, `sales.operator.v1`) are visible to end users.

### 2. Page header
- Breadcrumb **"Sales Operator / Channels"**
- H1 **"Connected customer channels"**
- Description: "Connect Instagram business accounts and manage the channels Sales Agent can use in **{workspace name}**."
- Buttons: **"Refresh"** (icon + label) · **"Connect Instagram"** (primary)

### 3. Permission / capability alert — conditional
`Alert` tone warning. Two copies:
- flag off → title **"Instagram unavailable"**, body "Instagram is not enabled for this workspace by the `agents.sales_operator.instagram_enabled` Cloud feature."
- permission missing → title **"Read-only channel access"**, body "Connecting Instagram requires `sales_operator.channel.manage` permission."

Both strings expose internal identifiers.

### 4. Instagram info panel
Icon, H2 **"Instagram business messaging"**, body "Instagram connection requires an eligible professional account linked through Meta's supported business configuration. Personal accounts are not automatically eligible.", and a trust line **"Secure connection via YDeck"** with a tooltip explaining the OAuth mechanism.

### 5. Channel groups
Grouped by provider (`instagram`, `facebook`, `telegram`, other). Each group: H2 provider name + a count ("1 connected account").

### 6. `ChannelConnectionCard` — per connection
- Avatar (profile image, or provider icon fallback); per-provider tint classes
- Provider label, H2 account name, `@username` or linked business name
- `StatusBadge` — Connected / other status
- Automated-replies indicator: **"Automated replies off"** / on
- Fact row: **"Last healthy"**, **"Last inbound activity"**, **"Authorization"** (e.g. "Expires 22 Aug 2026")
- Conditional warning: **"Authorization expires soon."** / "Refresh authorization to avoid interrupted message processing."
- Actions: **"Test connection"** · **"Refresh authorization"** · **"Pause"** · automated-replies toggle · **"Disconnect"** (danger)

## Functions

| Label | Does | Endpoint | Confirm | Implemented |
|---|---|---|---|---|
| Refresh | Reload channel list | `GET …/channels` | no | yes |
| Connect Instagram | Start Meta auth, redirect out | `POST …/channels/meta/begin` | no | yes |
| Test connection | Health check | `POST …/channels/{id}/test` | no | yes |
| Refresh authorization | Renew token | `POST …/channels/{id}/refresh` | no | yes |
| Pause / Resume | Stop or resume processing | `POST …/channels/{id}/pause` · `/resume` | no | yes |
| Automated replies toggle | Enable/disable agent replies | `PATCH …/channels/{id}/settings` | no | yes |
| Disconnect | Remove connection | `DELETE …/channels/{id}` | **yes** — `ConfirmationDialog` | yes |
| Try again (error state) | Re-fetch | `GET …/channels` | no | yes |

All **[code]**; none executed (read-only rule).

## States

| State | Treatment |
|---|---|
| Loading | `ChannelSkeleton` |
| Empty | `EmptyState` — "No customer channels connected" |
| Error (no data) | `EmptyState` — **"We couldn't load your connected channels"**, body "There was a problem communicating with YDeck Cloud. Your existing connections haven't been changed.", action "Try again", plus collapsed `ErrorDetails` (Request ID · error code · timestamp) |
| Capability disabled | Warning `Alert` + **expanded** technical details — **observed** |
| Permission denied | Warning `Alert`, actions disabled |
| Workspace missing | `channels-recovery` surface |
| Pending action | Per-connection spinner via `pendingAction` |

**Observed conflict:** the production screenshot shows the capability `Alert` with technical details
**expanded** at the top, and the channel-load error with technical details **collapsed** below —
two disclosure behaviours on one screen. The "Connect Instagram" button remained fully enabled
while the capability alert said the feature was off.

## Data and formatting
From `SalesChannelConnection`. Dates rendered as "15 Aug 2026, 14:00". Health derived from
`lastHealthyAt` / `lastErrorAt` / `safeErrorCode`. Authorization expiry from
`authorizationExpiresAt`.

## Copy
All hardcoded English. No RU/UZ.

## Responsive
≤1020px sidebar narrows to 210px; fact row collapses to one column. ≤760px the shell unwinds to
normal flow and the sidebar becomes a horizontal scrolling strip; identity, worker, planned list and
footer hide. ≤480px H1 drops to 24px, actions go full width.
