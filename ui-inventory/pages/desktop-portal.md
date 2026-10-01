# `/desktop-portal`

**Files:** `app/desktop-portal/page.tsx` → `components/workspace/DesktopPortalHome.tsx` +
`DesktopPortalComponents.tsx`
**Layout:** `RequireAuth` → `ConsoleShell` with `workspace-shell--portal` (keeps the portal's
dot-grid surface treatment). **Access:** authenticated. **Evidence:** [code].

## Sections
1. **Hero** — badge "YDeck Desktop Beta"; H1 "Create professional presentations with YDeck Desktop."; body "Turn documents, research, and ideas into structured, visually refined, editable presentations on macOS and Windows."
2. **Downloads** — `DownloadPlatformButton` for macOS and Windows, each with `ReleaseStatusMessage`. **Both currently `status="unavailable"`** and render disabled (`disabled aria-disabled="true"`). The platform is auto-detected to mark one "recommended".
3. **Meta row** — "Beta channel" · "Secure account pairing" · `DesktopConnectionStatus` (compact)
4. **Walkthrough** — `VideoWalkthroughCard`; video, poster and captions all come from
   `NEXT_PUBLIC_YDECK_DESKTOP_*` env vars and fall back to a static poster.
5. **Core capabilities** — 6 `CapabilityItem`s: Presentation studio · Quality review · Editable PPTX · Source-file support · Local workflows · Connected providers
6. **From source to deck** — 4 `GettingStartedStep`s: Install and connect · Add source material · Generate and review · Export and edit. Current step derived from live connection state.
7. **`AccountSummaryCard`** — plan, workspace, connection summary

## Guarantee asserted by tests
`DesktopPortalHome.tsx` contains **no hardcoded URLs** and no "Coming soon"/"placeholder"/"fake"
strings — download availability must come from real release data.

## States
Loading · not connected · connected (N devices) · attention · unavailable.
