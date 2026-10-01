import { Suspense } from "react";
import { AppShell } from "@/components/console/AppShell";
import { WorkspaceDashboard } from "@/components/workspace/WorkspaceDashboard";
import { RequireAuth } from "@/src/providers/auth-provider";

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
          <WorkspaceDashboard />
        </AppShell>
      </RequireAuth>
    </Suspense>
  );
}
