import { Suspense, type ReactNode } from "react";
import { VoiceAgentShell } from "@/components/voice-agent/VoiceAgentShell";
import { RequireAuth } from "@/src/providers/auth-provider";
import "./voice-agent.css";

/** Per user and per workspace, so rendered per request. */
export const dynamic = "force-dynamic";

export default function VoiceAgentLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="account-page account-page--center"><div className="account-skeleton-card" aria-label="Loading Voice Agent" /></main>}>
      <RequireAuth preserveSearchParams={false}>
        <VoiceAgentShell>{children}</VoiceAgentShell>
      </RequireAuth>
    </Suspense>
  );
}
