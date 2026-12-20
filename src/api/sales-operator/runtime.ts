import { apiRequest } from "@/src/api/client";
import type { MessageKey } from "@/src/i18n/keys";

/**
 * Whether Sales Agent itself is running. Separate from a channel's automated
 * replies switch: a channel can have replies on while the agent was never
 * started, and then every customer message is held without an answer.
 */

export type SalesAgentRuntimeStatus = "starting" | "running" | "paused" | "degraded" | "stopping" | "error" | "stopped";

export type SalesAgentRuntime = {
  status: SalesAgentRuntimeStatus | string;
  autoReplyEnabled: boolean;
};

export type SalesAgentReadinessCode = "PACKAGE_DISABLED" | "CONFIGURATION_REQUIRED" | "CHANNEL_REQUIRED" | "KNOWLEDGE_REQUIRED";

export type SalesAgentRuntimeReadiness = {
  ready: boolean;
  issues: { code: SalesAgentReadinessCode | string }[];
};

const runtimePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/runtime`;

function asRuntime(value: unknown): SalesAgentRuntime {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    status: typeof record.status === "string" ? record.status : "stopped",
    autoReplyEnabled: record.autoReplyEnabled === true,
  };
}

function asReadiness(value: unknown): SalesAgentRuntimeReadiness {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const issues = Array.isArray(record.issues) ? record.issues : [];
  return {
    ready: record.ready === true,
    issues: issues
      .map((issue) => (issue && typeof issue === "object" ? (issue as Record<string, unknown>).code : null))
      .filter((code): code is string => typeof code === "string")
      .map((code) => ({ code })),
  };
}

export async function getSalesAgentRuntime(workspaceId: string, signal?: AbortSignal) {
  return asRuntime(await apiRequest<unknown>(runtimePath(workspaceId), { signal }));
}

export async function getSalesAgentRuntimeReadiness(workspaceId: string, signal?: AbortSignal) {
  return asReadiness(await apiRequest<unknown>(`${runtimePath(workspaceId)}/readiness`, { signal }));
}

/** Starts Sales Agent. The server also switches its package on when the plan allows it. */
export async function startSalesAgentRuntime(workspaceId: string) {
  return asRuntime(await apiRequest<unknown>(`${runtimePath(workspaceId)}/start`, { method: "POST", body: {} }));
}

export async function resumeSalesAgentRuntime(workspaceId: string) {
  return asRuntime(await apiRequest<unknown>(`${runtimePath(workspaceId)}/resume`, { method: "POST", body: {} }));
}

/** What still has to be done before Start can work, in the owner's words. */
export type SalesAgentRunBlocker = { label: MessageKey; href: string | null };

const BLOCKERS: Record<string, SalesAgentRunBlocker> = {
  CONFIGURATION_REQUIRED: { label: "salesAgentRun.blocker.configuration", href: "/sales-operator/agent" },
  CHANNEL_REQUIRED: { label: "salesAgentRun.blocker.channel", href: null },
  KNOWLEDGE_REQUIRED: { label: "salesAgentRun.blocker.knowledge", href: "/sales-operator/knowledge" },
};

/**
 * Steps that only a refused Start reports. The package being off is left out of
 * the readiness list because Start switches it on; when Start still finds it off,
 * it is the step that is missing.
 */
const START_ONLY_BLOCKERS: Record<string, SalesAgentRunBlocker> = {
  PACKAGE_DISABLED: { label: "salesAgentRun.blocker.package", href: null },
};

/** The open steps a refused Start sent back in its details, if any. */
export function startRefusalIssues(details: unknown): string[] {
  if (!details || typeof details !== "object") return [];
  const issues = (details as { issues?: unknown }).issues;
  return Array.isArray(issues) ? issues.filter((issue): issue is string => typeof issue === "string") : [];
}

/** Why Start was refused, by the server's error code. */
const START_ERROR_KEYS: Record<string, MessageKey> = {
  SALES_OPERATOR_FEATURE_DISABLED: "salesAgentRun.error.featureOff",
  SALES_OPERATOR_PACKAGE_DISABLED: "salesAgentRun.error.planOff",
  KNOWLEDGE_NOT_APPROVED: "salesAgentRun.blocker.knowledge",
  CHANNEL_CONFIGURATION_INCOMPLETE: "salesAgentRun.error.incomplete",
};

export type SalesAgentRunView =
  | { kind: "hidden" }
  | { kind: "start" | "resume"; blockers: SalesAgentRunBlocker[]; error: MessageKey | null };

/**
 * Which notice the Channels page shows about Sales Agent. Hidden while it runs,
 * or while nothing is loaded yet. The package being off is not listed as a
 * blocker, because Start switches it on.
 */
export function salesAgentRunView(input: {
  runtime: SalesAgentRuntime | null;
  readiness: SalesAgentRuntimeReadiness | null;
  errorCode: string | null;
  /** The open steps a refused Start named, from its error details. */
  errorIssues?: string[];
}): SalesAgentRunView {
  const { runtime } = input;
  if (!runtime || runtime.status === "running" || runtime.status === "starting") return { kind: "hidden" };
  const fromReadiness = (input.readiness?.issues ?? []).map((issue) => BLOCKERS[issue.code]);
  const fromStart = (input.errorIssues ?? []).map((code) => BLOCKERS[code] ?? START_ONLY_BLOCKERS[code]);
  const blockers: SalesAgentRunBlocker[] = [];
  for (const blocker of [...fromReadiness, ...fromStart]) {
    if (blocker && !blockers.some((known) => known.label === blocker.label)) blockers.push(blocker);
  }
  const error = input.errorCode ? START_ERROR_KEYS[input.errorCode] ?? "salesAgentRun.error.generic" : null;
  return { kind: runtime.status === "paused" ? "resume" : "start", blockers, error };
}
