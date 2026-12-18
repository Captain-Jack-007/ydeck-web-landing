import { Suspense, type ReactNode } from "react";
import { SalesOperatorShell } from "@/components/sales-operator/SalesOperatorShell";
import { RequireAuth } from "@/src/providers/auth-provider";
import "./sales-operator.css";

/**
 * Rendered per request, never prerendered.
 *
 * These pages are per-user and per-workspace, so they were never meaningfully
 * static.
 */
export const dynamic = "force-dynamic";


export default function SalesOperatorLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="account-page account-page--center"><div className="account-skeleton-card" aria-label="Loading Sales Agent" /></main>}>
      <RequireAuth preserveSearchParams={false} preserveInstagramCompletionContext>
        <SalesOperatorShell>{children}</SalesOperatorShell>
      </RequireAuth>
    </Suspense>
  );
}
