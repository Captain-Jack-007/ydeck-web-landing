"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as salesOperatorApi from "@/src/api/sales-operator";
import type { InstagramAsset, SalesChannelConnection } from "@/src/api/sales-operator";
import {
  buildInstagramReturnUrl,
  isKnownConnection,
  liveChannelConnections,
  safeSalesOperatorError,
  safeSalesOperatorErrorCode,
  sanitizeInstagramAssets,
  validateCloudAuthorizationUrl,
  type SafeChannelError,
} from "@/src/lib/sales-operator-channels";
import { resolveConnectedInstagramChannel } from "@/src/lib/instagram-oauth-completion";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { parseSalesOperatorOverview, type SalesOperatorOverview } from "@/src/lib/sales-operator-overview";

type LoadStatus = "idle" | "loading" | "ready" | "error";
type ChannelAction = "test" | "refresh" | "pause" | "resume" | "automation" | "disconnect";

type InstagramAuthorizationState = {
  workspaceId: string;
  authorizationSessionId: string;
  assets: InstagramAsset[];
  status: LoadStatus;
  error: SafeChannelError | null;
};

type SalesOperatorChannelsContextValue = {
  status: LoadStatus;
  connections: SalesChannelConnection[];
  error: SafeChannelError | null;
  connectionActionError: { connectionId: string; action: ChannelAction; error: SafeChannelError } | null;
  canManage: boolean;
  instagramEnabled: boolean;
  pendingAction: string | null;
  instagramAuthorization: InstagramAuthorizationState | null;
  /** Server-reported waiting count and attention items; null when unavailable. */
  overview: SalesOperatorOverview | null;
  /** Whether the overview has been answered yet, so a page can wait for it rather than show 0. */
  overviewStatus: LoadStatus;
  refreshChannels: () => Promise<void>;
  beginInstagramConnection: () => Promise<void>;
  consumeInstagramCallback: (input: { workspaceId: string; authorizationSessionId: string }) => Promise<void>;
  clearInstagramAuthorization: () => void;
  confirmInstagramAssets: (externalAccountIds: string[]) => Promise<SalesChannelConnection | null>;
  testConnection: (connectionId: string) => Promise<void>;
  refreshAuthorization: (connectionId: string) => Promise<void>;
  pauseConnection: (connectionId: string) => Promise<void>;
  resumeConnection: (connectionId: string) => Promise<void>;
  setAutomatedReplies: (connectionId: string, enabled: boolean) => Promise<void>;
  disconnectConnection: (connectionId: string) => Promise<void>;
};

const SalesOperatorChannelsContext = createContext<SalesOperatorChannelsContextValue | null>(null);

/** Instagram returns to the console that started it. Cloud checks this origin against its allow-list. */
function configuredWebOrigin() {
  if (process.env.NEXT_PUBLIC_YDECK_WEB_ORIGIN) return process.env.NEXT_PUBLIC_YDECK_WEB_ORIGIN;
  if (typeof window !== "undefined") return window.location.origin;
  return "https://ydeck.app";
}

export function SalesOperatorChannelsProvider({ children }: { children: ReactNode }) {
  const { status: authStatus } = useAuth();
  const { summary: billingSummary } = useBilling();
  const { workspace, cacheVersion, hasPermission } = useWorkspace();
  const [status, setStatus] = useState<LoadStatus>("idle");
  const [connections, setConnections] = useState<SalesChannelConnection[]>([]);
  const [overview, setOverview] = useState<SalesOperatorOverview | null>(null);
  const [overviewStatus, setOverviewStatus] = useState<LoadStatus>("idle");
  const [connectionsWorkspaceId, setConnectionsWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState<SafeChannelError | null>(null);
  const [connectionActionError, setConnectionActionError] = useState<{ connectionId: string; action: ChannelAction; error: SafeChannelError } | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [instagramAuthorization, setInstagramAuthorization] = useState<InstagramAuthorizationState | null>(null);
  const requestVersion = useRef(0);
  const activeController = useRef<AbortController | null>(null);
  const beginPromise = useRef<Promise<void> | null>(null);
  const assetLoadPromise = useRef<Promise<void> | null>(null);
  const confirmPromise = useRef<Promise<SalesChannelConnection | null> | null>(null);
  const connectionActionPromises = useRef(new Map<string, Promise<void>>());
  const activeConnectionAction = useRef<string | null>(null);
  const currentWorkspaceId = workspace?.id ?? null;
  const currentWorkspaceIdRef = useRef(currentWorkspaceId);
  currentWorkspaceIdRef.current = currentWorkspaceId;
  const canManage = hasPermission("sales_operator.channel.manage");
  const billingSummaryMatchesWorkspace = !billingSummary?.workspaceId || billingSummary.workspaceId === currentWorkspaceId;
  const instagramEnabled = !billingSummaryMatchesWorkspace
    || billingSummary?.entitlements?.booleans?.["agents.sales_operator.instagram_enabled"] !== false;
  const instagramEnabledRef = useRef(instagramEnabled);
  instagramEnabledRef.current = instagramEnabled;

  const clearInstagramAuthorization = useCallback(() => {
    assetLoadPromise.current = null;
    confirmPromise.current = null;
    setInstagramAuthorization(null);
  }, []);

  const refreshChannels = useCallback(async () => {
    const workspaceId = currentWorkspaceId;
    const version = ++requestVersion.current;
    activeController.current?.abort();
    const controller = new AbortController();
    activeController.current = controller;
    setConnections([]);
    setConnectionsWorkspaceId(null);
    setError(null);
    setConnectionActionError(null);
    if (authStatus !== "authenticated" || !workspaceId) {
      setStatus("idle");
      return;
    }
    setStatus("loading");
    try {
      const response = await salesOperatorApi.listChannelConnections(workspaceId, controller.signal);
      if (requestVersion.current !== version || currentWorkspaceIdRef.current !== workspaceId) return;
      setConnections(liveChannelConnections(response.connections));
      setConnectionsWorkspaceId(workspaceId);
      setStatus("ready");
    } catch (loadError) {
      if (controller.signal.aborted || requestVersion.current !== version) return;
      setConnections([]);
      setConnectionsWorkspaceId(null);
      setError(safeSalesOperatorError(loadError));
      setStatus("error");
    }
  }, [authStatus, currentWorkspaceId]);

  /**
   * The overview was already being fetched here and thrown away. It is parsed
   * and kept now, so Home can show the waiting count and attention items the
   * server has been reporting all along.
   */
  const refreshDependents = useCallback(async (workspaceId: string) => {
    try {
      const [raw] = await Promise.all([
        salesOperatorApi.getSalesOperatorOverview(workspaceId),
        salesOperatorApi.reloadSalesOperatorDependents(workspaceId),
      ]);
      if (currentWorkspaceIdRef.current !== workspaceId) return;
      setOverview(parseSalesOperatorOverview(raw));
      setOverviewStatus("ready");
    } catch (loadError) {
      // A refresh after a change that fails keeps the overview already shown.
      if (currentWorkspaceIdRef.current === workspaceId) setOverviewStatus((current) => (current === "ready" ? current : "error"));
      throw loadError;
    }
  }, []);

  useEffect(() => {
    clearInstagramAuthorization();
    setPendingAction(null);
    void refreshChannels();
    // The overview was only refreshed after a mutation, so on a fresh load the
    // waiting count and attention items were never fetched at all.
    setOverview(null);
    setOverviewStatus(currentWorkspaceId ? "loading" : "idle");
    if (currentWorkspaceId) void refreshDependents(currentWorkspaceId).catch(() => undefined);

    // Deliberately no abort in the cleanup. It aborted whatever controller was
    // current, not the one this run created, so a re-run — and the workspace
    // provider bumps cacheVersion on every load — cancelled the newest
    // in-flight request. When the replacement run then returned early, status
    // was left on "idle" with no request outstanding and nothing to finish it:
    // channels stayed empty, the agent pill stayed on "Checking", and Home's
    // subtitle never left "Checking your workspace…".
    //
    // Cancelling the previous request is still handled where it belongs, at the
    // start of refreshChannels, and a stale response is discarded by the
    // requestVersion guard.
  }, [cacheVersion, clearInstagramAuthorization, currentWorkspaceId, refreshChannels, refreshDependents]);

  useEffect(() => {
    if (!instagramEnabled) {
      assetLoadPromise.current = null;
      confirmPromise.current = null;
      setInstagramAuthorization((current) => current ? {
        workspaceId: current.workspaceId,
        authorizationSessionId: "",
        assets: [],
        status: "error",
        error: safeSalesOperatorErrorCode("SALES_OPERATOR_FEATURE_DISABLED"),
      } : current);
    }
  }, [instagramEnabled]);


  const beginInstagramConnection = useCallback(async () => {
    if (beginPromise.current) return beginPromise.current;
    const workspaceId = currentWorkspaceId;
    if (!workspaceId || !canManage || !instagramEnabled) {
      setError(safeSalesOperatorError(new Error("Channel management is unavailable.")));
      return;
    }
    const run = (async () => {
      setPendingAction("instagram:begin");
      setError(null);
      clearInstagramAuthorization();
      try {
        const redirectTarget = buildInstagramReturnUrl(configuredWebOrigin(), workspaceId);
        const response = await salesOperatorApi.beginInstagramAuthorization(workspaceId, redirectTarget);
        if (currentWorkspaceIdRef.current !== workspaceId || !instagramEnabledRef.current) return;
        window.location.assign(validateCloudAuthorizationUrl(response.authorizationUrl));
      } catch (beginError) {
        if (currentWorkspaceIdRef.current === workspaceId && instagramEnabledRef.current) setError(safeSalesOperatorError(beginError));
      } finally {
        setPendingAction((current) => current === "instagram:begin" ? null : current);
        beginPromise.current = null;
      }
    })();
    beginPromise.current = run;
    return run;
  }, [canManage, clearInstagramAuthorization, currentWorkspaceId, instagramEnabled]);

  const consumeInstagramCallback = useCallback(async (input: { workspaceId: string; authorizationSessionId: string }) => {
    if (assetLoadPromise.current) return assetLoadPromise.current;
    if (!instagramEnabled) {
      setInstagramAuthorization({
        workspaceId: currentWorkspaceId ?? input.workspaceId,
        authorizationSessionId: "",
        assets: [],
        status: "error",
        error: safeSalesOperatorErrorCode("SALES_OPERATOR_FEATURE_DISABLED"),
      });
      return;
    }
    if (!currentWorkspaceId || input.workspaceId !== currentWorkspaceId) {
      setInstagramAuthorization({
        workspaceId: currentWorkspaceId ?? input.workspaceId,
        authorizationSessionId: "",
        assets: [],
        status: "error",
        error: {
          code: "WORKSPACE_MISMATCH",
          message: "This Instagram authorization was started in a different workspace.",
          remediation: "Switch back to the original workspace or start a new connection here.",
          retryable: true,
          requestId: null,
        },
      });
      return;
    }
    const workspaceId = currentWorkspaceId;
    const controller = new AbortController();
    const run = (async () => {
      setInstagramAuthorization({
        workspaceId,
        authorizationSessionId: input.authorizationSessionId,
        assets: [],
        status: "loading",
        error: null,
      });
      try {
        const response = await salesOperatorApi.listInstagramAssets(workspaceId, input.authorizationSessionId, controller.signal);
        if (currentWorkspaceIdRef.current !== workspaceId || !instagramEnabledRef.current) return;
        setInstagramAuthorization({
          workspaceId,
          authorizationSessionId: input.authorizationSessionId,
          assets: sanitizeInstagramAssets(response.assets),
          status: "ready",
          error: null,
        });
      } catch (assetError) {
        if (controller.signal.aborted || currentWorkspaceIdRef.current !== workspaceId || !instagramEnabledRef.current) return;
        setInstagramAuthorization({
          workspaceId,
          authorizationSessionId: input.authorizationSessionId,
          assets: [],
          status: "error",
          error: safeSalesOperatorError(assetError),
        });
      } finally {
        assetLoadPromise.current = null;
      }
    })();
    assetLoadPromise.current = run;
    return run;
  }, [currentWorkspaceId, instagramEnabled]);

  const confirmInstagramAssets = useCallback(async (externalAccountIds: string[]) => {
    if (confirmPromise.current) return confirmPromise.current;
    const authorization = instagramAuthorization;
    const workspaceId = currentWorkspaceId;
    // Each refusal below sends nothing to Cloud, so it must name its reason:
    // a confirm that returns quietly leaves the account unconnected while the
    // page still looks finished.
    const refuse = (code: string, message: string, remediation: string) => {
      setInstagramAuthorization((current) => current ? {
        ...current,
        error: { code, message, remediation, retryable: true, requestId: null },
      } : current);
      return null;
    };
    if (!authorization || authorization.status !== "ready") {
      return refuse(
        "META_AUTH_EXPIRED",
        "This Instagram connection request is no longer available.",
        "Start a new Instagram connection from Channels.",
      );
    }
    if (!workspaceId || authorization.workspaceId !== workspaceId) {
      return refuse(
        "WORKSPACE_MISMATCH",
        "This Instagram authorization was started in a different workspace.",
        "Switch back to the original workspace or start a new connection here.",
      );
    }
    if (!canManage) {
      return refuse(
        "SALES_OPERATOR_PERMISSION_DENIED",
        "Only owners and admins can connect channels.",
        "Ask an owner or admin of this workspace to connect Instagram.",
      );
    }
    if (!instagramEnabled) {
      return refuse(
        "SALES_OPERATOR_FEATURE_DISABLED",
        "Instagram isn't enabled for this workspace yet.",
        "Check this workspace's plan, then start the connection again.",
      );
    }
    const eligibleIds = new Set(authorization.assets.map((asset) => asset.externalAccountId));
    const selectedIds = [...new Set(externalAccountIds)].filter((id) => eligibleIds.has(id));
    if (externalAccountIds.length === 0 || selectedIds.length !== new Set(externalAccountIds).size) {
      return refuse(
        "SALES_OPERATOR_META_ASSET_NOT_ELIGIBLE",
        "Choose one of the Instagram accounts shown here.",
        "Pick the account again, then press Connect.",
      );
    }

    const run = (async () => {
      setPendingAction("instagram:confirm");
      setError(null);
      try {
        await salesOperatorApi.confirmInstagramAssets(workspaceId, authorization.authorizationSessionId, selectedIds);
        if (currentWorkspaceIdRef.current !== workspaceId || !instagramEnabledRef.current) return null;
        setPendingAction("instagram:verify");
        const [channelResponse] = await Promise.all([
          salesOperatorApi.listChannelConnections(workspaceId),
          refreshDependents(workspaceId),
        ]);
        if (currentWorkspaceIdRef.current !== workspaceId || !instagramEnabledRef.current) return null;
        const connected = resolveConnectedInstagramChannel(channelResponse.connections, selectedIds);
        setConnections(liveChannelConnections(channelResponse.connections));
        setConnectionsWorkspaceId(workspaceId);
        setStatus("ready");
        if (!connected) {
          setInstagramAuthorization((current) => current ? {
            ...current,
            error: {
              code: "CHANNEL_VERIFICATION_FAILED",
              message: "YDeck could not verify the Instagram connection yet.",
              remediation: "Check your channels before trying the connection again.",
              retryable: false,
              requestId: null,
            },
          } : current);
          return null;
        }
        clearInstagramAuthorization();
        return connected;
      } catch (confirmError) {
        if (currentWorkspaceIdRef.current === workspaceId && instagramEnabledRef.current) {
          setInstagramAuthorization((current) => current ? { ...current, error: safeSalesOperatorError(confirmError) } : current);
        }
        return null;
      } finally {
        setPendingAction((current) => ["instagram:confirm", "instagram:verify"].includes(current ?? "") ? null : current);
        confirmPromise.current = null;
      }
    })();
    confirmPromise.current = run;
    return run;
  }, [canManage, clearInstagramAuthorization, currentWorkspaceId, instagramAuthorization, instagramEnabled, refreshDependents]);

  const runConnectionAction = useCallback(async (
    connectionId: string,
    action: ChannelAction,
    mutation: (workspaceId: string, connectionId: string) => Promise<unknown>,
  ) => {
    const workspaceId = currentWorkspaceId;
    const visibleConnections = connectionsWorkspaceId === workspaceId ? connections : [];
    const targetConnection = visibleConnections.find((connection) => connection.id === connectionId);
    if (
      !workspaceId
      || !canManage
      || !targetConnection
      || !isKnownConnection(visibleConnections, connectionId)
      || (targetConnection.provider === "instagram" && !instagramEnabled)
      || pendingAction
      || activeConnectionAction.current
    ) return;
    const actionKey = `${connectionId}:${action}`;
    const existing = connectionActionPromises.current.get(actionKey);
    if (existing) return existing;
    const run = (async () => {
      activeConnectionAction.current = actionKey;
      setPendingAction(actionKey);
      setError(null);
      setConnectionActionError(null);
      try {
        await mutation(workspaceId, connectionId);
        if (currentWorkspaceIdRef.current !== workspaceId) return;
        await Promise.all([refreshChannels(), refreshDependents(workspaceId)]);
      } catch (actionError) {
        if (currentWorkspaceIdRef.current === workspaceId) {
          const safeError = safeSalesOperatorError(actionError);
          setError(safeError);
          setConnectionActionError({ connectionId, action, error: safeError });
        }
        throw actionError;
      } finally {
        connectionActionPromises.current.delete(actionKey);
        if (activeConnectionAction.current === actionKey) activeConnectionAction.current = null;
        setPendingAction((current) => current === actionKey ? null : current);
      }
    })();
    connectionActionPromises.current.set(actionKey, run);
    return run;
  }, [canManage, connections, connectionsWorkspaceId, currentWorkspaceId, instagramEnabled, pendingAction, refreshChannels, refreshDependents]);

  const visibleConnections = connectionsWorkspaceId === currentWorkspaceId ? connections : [];
  const visibleInstagramAuthorization = instagramAuthorization?.workspaceId === currentWorkspaceId
    ? instagramAuthorization
    : null;

  const value = useMemo<SalesOperatorChannelsContextValue>(() => ({
    status,
    connections: visibleConnections,
    error,
    connectionActionError,
    canManage,
    instagramEnabled,
    pendingAction,
    instagramAuthorization: visibleInstagramAuthorization,
    overview,
    overviewStatus,
    refreshChannels,
    beginInstagramConnection,
    consumeInstagramCallback,
    clearInstagramAuthorization,
    confirmInstagramAssets,
    testConnection: (connectionId) => runConnectionAction(connectionId, "test", salesOperatorApi.testChannelConnection),
    refreshAuthorization: (connectionId) => runConnectionAction(connectionId, "refresh", salesOperatorApi.refreshChannelAuthorization),
    pauseConnection: (connectionId) => runConnectionAction(connectionId, "pause", salesOperatorApi.pauseChannel),
    resumeConnection: (connectionId) => runConnectionAction(connectionId, "resume", salesOperatorApi.resumeChannel),
    setAutomatedReplies: (connectionId, enabled) => runConnectionAction(
      connectionId,
      "automation",
      (workspaceId, id) => salesOperatorApi.updateChannelSettings(workspaceId, id, enabled),
    ),
    disconnectConnection: (connectionId) => runConnectionAction(connectionId, "disconnect", salesOperatorApi.disconnectChannel),
  }), [
    beginInstagramConnection,
    canManage,
    overview,
    overviewStatus,
    clearInstagramAuthorization,
    confirmInstagramAssets,
    visibleConnections,
    consumeInstagramCallback,
    error,
    connectionActionError,
    instagramEnabled,
    visibleInstagramAuthorization,
    pendingAction,
    refreshChannels,
    runConnectionAction,
    status,
  ]);

  return <SalesOperatorChannelsContext.Provider value={value}>{children}</SalesOperatorChannelsContext.Provider>;
}

export function useSalesOperatorChannels() {
  const context = useContext(SalesOperatorChannelsContext);
  if (!context) throw new Error("useSalesOperatorChannels must be used within SalesOperatorChannelsProvider.");
  return context;
}
