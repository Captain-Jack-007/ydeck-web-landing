# Component catalog

77 exported components. Grouped by directory. "Observed" means the component was seen rendered in
the running app; everything else is read from source.

## Layout and shell

| Component | File | Props / variants | Used by |
|---|---|---|---|
| `ConsoleShell` | `components/console/ConsoleShell.tsx` | `sidebar?`, `sidebarLabel?`, `sidebarClassName?`, `surfaceClassName?`, `beforeContent?` | Every console route |
| `ProductTopBar` | `components/workspace/ProductTopBar.tsx` | none | Mounted once, inside `ConsoleShell` |
| `ConsoleNav` | `components/console/ConsoleNav.tsx` | none | `ProductTopBar` |
| `SalesOperatorShell` | `components/sales-operator/SalesOperatorShell.tsx` | `children` | `/sales-operator/*` |
| `SettingsShell` | `components/account/ui.tsx:412` | `children` | `/settings/*` |
| `AuthShell` | `components/account/ui.tsx:220` | `children`, title/subtitle | `/auth/*` — **observed** |
| `AppProviders` | `src/providers/app-providers.tsx` | wraps 6 providers | Root layout |

## Primitives (`components/account/ui.tsx`)

This file is the de facto design system — 20 exports in one 1000-line file.

| Component | Line | Props / variants |
|---|---|---|
| `Button` | 36 | `variant`: primary · secondary · danger · ghost; `loading`, `loadingLabel` |
| `TextInput` | 65 | `label`, `hint`, `error` |
| `PasswordInput` | 95 | as above + `trailing` (reveal toggle) |
| `SelectInput` | 99 | `label`, `hint`, `error` |
| `Alert` | 121 | `tone`, `title` |
| `StatusBadge` | 155 | `tone` — free-form string, slugified into a class |
| `SkeletonBlock` | 160 | `rows` (default 3) |
| `ErrorDetails` | 170 | `requestId`, `category`, `timestamp` — `<details>`, collapsed |
| `EmptyState` | 191 | `icon?`, `title`, `children`, `action?` |
| `SettingsHeader` | 569 | `title`, `description`, `action?`, `scope` |
| `Panel` | 620 | section container |
| `SettingsRow` | 649 | label + value + action row |
| `RecoveryState` | 680 | error recovery surface |
| `WorkspaceRequiredState` | 715 | shown when no workspace resolves |
| `StatusSummary` / `StatusItem` | 838 / 842 | status list |
| `ConfirmationDialog` | 875 | destructive-action confirm |
| `DangerZone` | 993 | `title`, `description` |

## Console (new surfaces)

| Component | File | Props |
|---|---|---|
| `PageHeader` | `components/console/PageHeader.tsx:7` | `title`, `description?`, `actions?` |
| `SectionHeader` | `components/console/PageHeader.tsx:28` | `title`, `description?`, `action?` |
| `MetricCard` | `components/console/MetricCard.tsx` | `label`, `value`, `hint?`, `href?`, `loading?` |
| `AgentCard` | `components/console/AgentCard.tsx` | `agent`, `status` — presentational only |
| `AgentsPage` | `components/console/AgentsPage.tsx` | none |
| `IntegrationsPage` | `components/console/IntegrationsPage.tsx` | none |
| `WorkspaceDashboard` | `components/workspace/WorkspaceDashboard.tsx` | none |

## Sales Operator

| Component | File | Notes |
|---|---|---|
| `ChannelsPage` | `components/sales-operator/ChannelsPage.tsx` | Channel list + connect panel |
| `ChannelConnectionCard` | `…/ChannelConnectionCard.tsx` | Per-channel card; avatar variants per provider |
| `InstagramAssetSelection` | `…/InstagramAssetSelection.tsx` | Post-OAuth account picker |
| `InstagramOAuthError` | `…/InstagramOAuthError.tsx` | OAuth failure surface |

## Desktop

| Component | File |
|---|---|
| `DesktopPortalHome` | `components/workspace/DesktopPortalHome.tsx` |
| `DownloadPlatformButton` | `…/DesktopPortalComponents.tsx:48` — `platform`, `recommended`, `status`, `downloadUrl` |
| `ReleaseStatusMessage` | `:80` |
| `DesktopConnectionStatus` | `:110` — `summary`, `compact` |
| `VideoWalkthroughCard` | `:152` |
| `CapabilityItem` | `:285` |
| `GettingStartedStep` | `:294` |
| `AccountSummaryCard` | `:303` |

## Public site

`YDeckPage`, `BrandLockup`, `HomePageClient`, `LegalPage`, `LegalDocument`, `LegalSection`,
`LegalContactDetails`, `WaitlistForm`, `WaitlistModal`, `WaitlistPageClient`, `ScrollToTopOnLoad`.

## Providers

`AuthProvider` (+ `RequireAuth`), `AccountProvider`, `WorkspaceProvider`, `BillingProvider`,
`DeviceProvider`, `SalesOperatorChannelsProvider`.

## Dead components

Present in the repo, imported by nothing:

`components/ydeck/sections/` — `FinalCTA`, `Footer`, `PrivacySection`, `FixedFeatureReveal`,
`TemplatesSection`, `UseCasesSection`, `WorkflowSection`
`components/ydeck/components/` — `DeckCommandCenter`, `HeroBackground`, `Motion` (`FadeUp`,
`WordsPullUp`), `Navbar`, `ParticleCanvas`, `TypingPrompt`
`components/ydeck/i18n/localeContent.tsx`

All belong to a previous reporting-era landing page.

## Duplicates and near-duplicates

| Job | Implementations |
|---|---|
| Status pill | `StatusBadge` (`account-badge--<tone>`); `.agent-card__status` (own classes); `.yd-pill` (landing); inline `channel-card__status` |
| Empty state | `EmptyState` primitive; inline `.console-placeholder`; inline "No activity yet" block |
| Page title | `SettingsHeader`; `PageHeader`; `.channels-header h1`; `.desktop-portal__hero-copy h1` |
| Sidebar | `.console-sidebar` + `.settings-sidebar` + `.sales-operator-sidebar` on the same element |
| Loading | `SkeletonBlock`; `ChannelSkeleton`; `.account-skeleton-card`; `.metric-card__skeleton`; text "Loading…" |
| Button | `Button` component (console) vs `.yd-btn` classes (landing) — two systems |
