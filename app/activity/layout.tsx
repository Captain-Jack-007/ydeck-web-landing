import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";
import { RequireAuth } from "@/src/providers/auth-provider";

/**
 * Rendered per request, never prerendered.
 *
 * Per-user and per-workspace, so never meaningfully static — and static
 * generation would freeze the feature flags the root layout resolves, so a flag
 * flipped at deploy time would not reach the navigation until the next build.
 */
export const dynamic = "force-dynamic";

export default function ActivityLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="account-page account-page--center">
          <div className="account-skeleton-card" aria-label="Loading activity" />
        </main>
      }
    >
      <RequireAuth>
        <AppShell>{children}</AppShell>
      </RequireAuth>
    </Suspense>
  );
}
