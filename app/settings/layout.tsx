import type { ReactNode } from "react";
import { Suspense } from "react";
import { RequireAuth } from "@/src/providers/auth-provider";
import { SettingsShell } from "@/components/account/ui";
import "./settings-production.css";

/**
 * Rendered per request, never prerendered.
 *
 * These pages are per-user and per-workspace, so they were never meaningfully
 * static.
 */
export const dynamic = "force-dynamic";


export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="account-page account-page--center"><div className="account-skeleton-card" aria-label="Loading account" /></main>}>
      <RequireAuth>
        <SettingsShell>{children}</SettingsShell>
      </RequireAuth>
    </Suspense>
  );
}
