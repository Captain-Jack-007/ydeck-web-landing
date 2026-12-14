---
name: web-console
description: Child skill of ydeck-web. Use for the signed-in YDeck web console - auth flows, workspaces and roles, account settings, billing and credits, devices and desktop pairing, Sales Operator channels and inbox, Agent setup and activity - and its API client for the main cloud server.
---

# Web console (child of ydeck-web)

## Where things live

- Pages: `app/workspace`, `app/settings`, `app/desktop`, `app/desktop-portal`, `app/sales-operator`, `app/agents`, `app/activity`, `app/integrations`, `app/connect`, `app/auth`.
- API client: `src/api/client.ts` plus one folder per area (`auth`, `account`, `workspace`, `billing`, `devices`, `sales-operator`, `report-templates`, `credits.ts`); shared types in `src/api/types.ts`.
- State: `src/providers/*-provider.tsx`. Helpers: `src/lib/*`. Components: `components/console`, `components/workspace`, `components/account`, `components/sales-operator`.
- Contracts to follow: the root `frontend-*-integration.md`, `desktop-*.md` and `workspaces-rbac-frontend-integration.md` files. The cloud server's source and tests are the final word.

## Rules

- The cloud server owns the API. Never fake production data in the console; if an endpoint is missing, report it to the parent instead of mocking it.
- Tokens: keep the existing auth storage and refresh logic in `src/lib/auth-*` and `src/providers/auth-provider.tsx`; never put tokens in URLs, logs or localStorage keys that are not already used.
- Billing redirects only to hosts in `NEXT_PUBLIC_YDECK_ALLOWED_BILLING_HOSTS` (`src/lib/billing-url.ts`).
- Role checks in the UI mirror server permissions but never replace them.
- There are no page switches: a page ships when the live server serves its routes. Hide what a person may not use by server permission only.
- Every string through i18n.

## Done means

Tests for the provider/lib logic you changed (`tests/*.test.ts`), `web-tests` passing, and a list of server endpoints the change relies on.
