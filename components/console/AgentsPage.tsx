"use client";

import { AgentCard } from "@/components/console/AgentCard";
import { PageHeader, SectionHeader } from "@/components/console/PageHeader";
import { AgentGridSkeleton, Loading } from "@/components/console/Skeleton";
import { AddSalesAgentButton } from "@/components/sales-operator/AddSalesAgent";
import { AddVoiceAgentButton } from "@/components/voice-agent/AddVoiceAgent";
import { isSalesAgentNotAdded } from "@/src/lib/agent-status";
import { AGENTS, groupAgents, resolveAgentStatus, type AgentDefinition } from "@/src/lib/agents";
import { getDesktopConnectionSummary } from "@/src/lib/desktop-portal";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useVoiceAgent } from "@/src/providers/voice-agent-provider";

/**
 * The agent catalogue: the agents this workspace has, the ones it can add (each card with its own Add button), and
 * the planned ones. Adding an agent lists it in the sidebar beside the others.
 */
export function AgentsPage() {
  const { t } = useI18n();
  const { devices, status: devicesStatus } = useDevices();
  const { connections, status: channelsStatus, error: channelsError } = useSalesOperatorChannels();
  const voice = useVoiceAgent();

  const context = {
    channels: connections,
    channelsStatus,
    channelsErrorCode: channelsError?.code,
    desktop: getDesktopConnectionSummary(devices, devicesStatus),
    // When the server can't say, the card keeps its plain "Available" rather than guessing "Not added".
    voice: voice.load === "error" ? undefined : { added: voice.added, speechReady: voice.status?.browserTest.available ?? false },
  };

  const salesNotAdded = channelsStatus === "error" && isSalesAgentNotAdded(channelsError?.code);
  // Voice Agent is "to add" only when the server answered that it isn't added. If the server can't say (an older
  // server, or one that can't be reached), its card stays with the workspace's agents, as before.
  const voiceToAdd = voice.load === "ready" && voice.added === false;
  const { inWorkspace, toAdd, planned } = groupAgents(AGENTS, { "sales-operator": salesNotAdded ? false : null, "voice-agent": voiceToAdd ? false : null });
  // Until each agent's state is in, a skeleton, not a card that says "Checking".
  const loading = channelsStatus === "idle" || channelsStatus === "loading" || voice.load === "loading";

  const addButton = (agent: AgentDefinition) => {
    if (agent.id === "voice-agent") return <AddVoiceAgentButton />;
    if (agent.id === "sales-operator") return <AddSalesAgentButton />;
    return undefined;
  };

  return (
    <>
      <PageHeader
        title={t("agents.title")}
        description={t("agents.subtitle")}
      />

      <section className="sec" aria-labelledby="agents-installed">
        <SectionHeader title={<span id="agents-installed">{t("agents.installed")}</span>} />
        {loading ? (
          <Loading><AgentGridSkeleton count={inWorkspace.length || 1} /></Loading>
        ) : (
          <div className="agent-grid">
            {inWorkspace.map((agent) => (
              <AgentCard key={agent.id} agent={agent} status={resolveAgentStatus(agent, context)} />
            ))}
          </div>
        )}
      </section>

      {!loading && toAdd.length > 0 ? (
        <section className="sec" aria-labelledby="agents-to-add">
          <SectionHeader
            title={<span id="agents-to-add">{t("agents.toAdd")}</span>}
            description={t("agents.toAdd.text")}
          />
          <div className="agent-grid">
            {toAdd.map((agent) => (
              <AgentCard key={agent.id} agent={agent} status={resolveAgentStatus(agent, context)} action={addButton(agent)} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="sec" aria-labelledby="agents-upcoming">
        <SectionHeader
          title={<span id="agents-upcoming">{t("agents.planned")}</span>}
          description={t("agents.planned.text")}
        />
        <div className="agent-grid">
          {planned.map((agent) => (
            <AgentCard key={agent.id} agent={agent} status={resolveAgentStatus(agent, context)} />
          ))}
        </div>
      </section>
    </>
  );
}
