import { Suspense } from "react";
import { AppShell } from "@/components/console/AppShell";
import { HomeView } from "@/components/workspace/HomeView";
import { RequireAuth } from "@/src/providers/auth-provider";

/**
 * Rendered per request, never prerendered.
 *
 * These pages are per-user and per-workspace, so they were never meaningfully
 * static.
 */
export const dynamic = "force-dynamic";


export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <main className="account-page account-page--center">
          <div className="account-skeleton-card" aria-label="Loading workspace" />
        </main>
      }
    >
      <RequireAuth>
        <AppShell>
          <HomeView />
        </AppShell>
      </RequireAuth>
    </Suspense>
  );
}
