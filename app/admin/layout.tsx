import { Suspense, type ReactNode } from "react";
import { AdminGate } from "@/components/admin/AdminProvider";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { RequireAuth } from "@/src/providers/auth-provider";
import "./admin.css";

/** Per request, never prerendered: what it shows depends on who is signed in. */
export const dynamic = "force-dynamic";

export const metadata = { title: "YDeck admin", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="account-page account-page--center"><div className="account-skeleton-card" aria-label="Loading admin" /></main>}>
      <RequireAuth>
        <ConsoleShell>
          <AdminGate>{children}</AdminGate>
        </ConsoleShell>
      </RequireAuth>
    </Suspense>
  );
}
