"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { YDeckApiError } from "@/src/api/client";
import {
  addVoiceAgent,
  getVoiceAgentStatus,
  isVoiceAgentAdded,
  removeVoiceAgent,
  type VoiceAgentStatus,
} from "@/src/api/voice-agent";
import { useAuth } from "@/src/providers/auth-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

type Load = "loading" | "ready" | "error";
type Change = "adding" | "removing" | null;

export type VoiceAgentValue = {
  status: VoiceAgentStatus | null;
  load: Load;
  error: YDeckApiError | null;
  reload: () => void;
  /** Whether the workspace has Voice Agent: null until the server has answered, false when it can't be reached. */
  added: boolean | null;
  /** Owners can add and remove it; members only use it. */
  canManage: boolean;
  change: Change;
  /** Why the last add or remove failed, as a server code; null when it worked or nothing was tried. */
  changeError: string | null;
  add: () => Promise<boolean>;
  remove: () => Promise<boolean>;
};

const noop = async () => false;
const VoiceAgentContext = createContext<VoiceAgentValue>({
  status: null,
  load: "loading",
  error: null,
  reload: () => undefined,
  added: null,
  canManage: false,
  change: null,
  changeError: null,
  add: noop,
  remove: noop,
});

/**
 * Voice Agent's status for the workspace, kept with the console's other workspace state so the sidebar, the Agents
 * page and Voice Agent's own pages read one answer, and adding or removing it shows everywhere at once.
 * It stays inert for visitors who are signed out or can't see calls.
 */
export function VoiceAgentProvider({ children }: { children: ReactNode }) {
  const { status: authStatus } = useAuth();
  const { workspace, hasPermission } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const canRead = hasPermission("voice.call.read");
  const canManage = hasPermission("voice.settings.manage");
  const [status, setStatus] = useState<VoiceAgentStatus | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [error, setError] = useState<YDeckApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [change, setChange] = useState<Change>(null);
  const [changeError, setChangeError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(null);
    setError(null);
    if (authStatus !== "authenticated" || !workspaceId) {
      setLoad("loading");
      return;
    }
    if (!canRead) {
      setLoad("error");
      return;
    }
    const controller = new AbortController();
    setLoad("loading");
    getVoiceAgentStatus(workspaceId, controller.signal)
      .then((next) => { setStatus(next); setLoad("ready"); })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof YDeckApiError ? caught : null);
        setLoad("error");
      });
    return () => controller.abort();
  }, [authStatus, workspaceId, canRead, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  const apply = useCallback(async (kind: Exclude<Change, null>) => {
    if (!workspaceId || change) return false;
    setChange(kind);
    setChangeError(null);
    try {
      const result = kind === "adding" ? await addVoiceAgent(workspaceId) : await removeVoiceAgent(workspaceId);
      setStatus((current) => (current ? { ...current, added: result.added, addedAt: result.addedAt } : current));
      return true;
    } catch (caught) {
      setChangeError(caught instanceof YDeckApiError ? (caught.status === 403 ? "FORBIDDEN" : caught.code || "UNKNOWN") : "UNKNOWN");
      return false;
    } finally {
      setChange(null);
    }
  }, [workspaceId, change]);

  const add = useCallback(() => apply("adding"), [apply]);
  const remove = useCallback(() => apply("removing"), [apply]);
  const added = load === "ready" ? isVoiceAgentAdded(status) : load === "error" ? false : null;

  const value = useMemo<VoiceAgentValue>(
    () => ({ status, load, error, reload, added, canManage, change, changeError, add, remove }),
    [status, load, error, reload, added, canManage, change, changeError, add, remove],
  );
  return <VoiceAgentContext.Provider value={value}>{children}</VoiceAgentContext.Provider>;
}

export function useVoiceAgent() {
  return useContext(VoiceAgentContext);
}
