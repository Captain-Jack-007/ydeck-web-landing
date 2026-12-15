"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { YDeckApiError } from "@/src/api/client";
import { getVoiceAgentStatus, type VoiceAgentStatus } from "@/src/api/voice-agent";
import { useWorkspace } from "@/src/providers/workspace-provider";

type Load = "loading" | "ready" | "error";
type Value = { status: VoiceAgentStatus | null; load: Load; error: YDeckApiError | null; reload: () => void };

const VoiceAgentContext = createContext<Value>({ status: null, load: "loading", error: null, reload: () => undefined });

/** Voice Agent's status for the workspace, loaded once for the shell and every page inside it. */
export function VoiceAgentProvider({ children }: { children: ReactNode }) {
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const [status, setStatus] = useState<VoiceAgentStatus | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [error, setError] = useState<YDeckApiError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setLoad("loading");
    getVoiceAgentStatus(workspaceId, controller.signal)
      .then((next) => { setStatus(next); setError(null); setLoad("ready"); })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof YDeckApiError ? caught : null);
        setLoad("error");
      });
    return () => controller.abort();
  }, [workspaceId, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const value = useMemo(() => ({ status, load, error, reload }), [status, load, error, reload]);
  return <VoiceAgentContext.Provider value={value}>{children}</VoiceAgentContext.Provider>;
}

export function useVoiceAgent() {
  return useContext(VoiceAgentContext);
}
