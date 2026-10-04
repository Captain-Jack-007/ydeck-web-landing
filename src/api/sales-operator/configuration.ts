import { apiRequest } from "@/src/api/client";

/**
 * Sales Agent configuration.
 *
 * The console already fetched this and discarded it. Shapes are from the
 * running server (verified against the dev seed), not from the proposal.
 *
 * `expectedRevision` is optional but always sent: without it a save from a
 * stale page silently overwrites someone else's change, and `revision: 0` is
 * the server's own marker for "no configuration saved yet".
 */

export type LocalizedText = { uz?: string; ru?: string; en?: string };

export type SalesConfiguration = {
  businessProfile: {
    companyName?: string;
    industry?: string;
    description?: string;
    branches?: string[];
    workingHours?: string;
    contactDetails?: string;
    languages?: string[];
    serviceArea?: string;
  };
  behavior: {
    tone?: string;
    disclosure?: LocalizedText;
    greeting?: LocalizedText;
    outOfHoursResponse?: LocalizedText;
    maximumQuestionsBeforeHandoff?: number;
    responseDelaySeconds?: number;
    restrictedTopics?: string[];
    prohibitedPromises?: string[];
    discountPolicy?: string;
    stopPhrases?: string[];
    minimumConfidence?: number;
  };
  handoff: {
    destinationTeam?: string;
    managerIds?: string[];
    highValueLeadThreshold?: number;
    complaintEscalation?: boolean;
    returnRequiresExplicitAction?: boolean;
    holdingMessage?: { enabled: boolean; text: LocalizedText };
  };
  followUps?: { enabled: boolean; steps: unknown[] };
  qualificationFields?: unknown[];
};

export type ConfigurationResponse = {
  configuration: SalesConfiguration;
  completedSteps: string[];
  launchedAt: string | null;
  revision: number;
};

const path = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/configuration`;

export function getSalesConfiguration(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<ConfigurationResponse>(path(workspaceId), { signal });
}

export function saveSalesConfiguration(
  workspaceId: string,
  input: { configuration: SalesConfiguration; completedSteps: string[]; expectedRevision: number },
) {
  return apiRequest<{ configuration: SalesConfiguration; completedSteps: string[]; revision: number }>(
    path(workspaceId),
    { method: "PUT", body: input },
  );
}
