"use client";

import { AgentCard } from "@/components/console/AgentCard";
import { PageHeader, SectionHeader } from "@/components/console/PageHeader";
import { AGENTS, resolveAgentStatus } from "@/src/lib/agents";
import { getDesktopConnectionSummary } from "@/src/lib/desktop-portal";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";

export function AgentsPage() {
  const { t } = useI18n();
  const { devices, status: devicesStatus } = useDevices();
  const { connections, status: channelsStatus, error: channelsError } = useSalesOperatorChannels();

  const context = {
    channels: connections,
    channelsStatus,
    channelsErrorCode: channelsError?.code,
    desktop: getDesktopConnectionSummary(devices, devicesStatus),
  };

  const installed = AGENTS.filter((agent) => agent.availability === "available");
  const upcoming = AGENTS.filter((agent) => agent.availability === "coming_soon");

  return (
    <>
      <PageHeader
        title={t("agents.title")}
        description={t("agents.subtitle")}
      />

      <section className="console-section" aria-labelledby="agents-installed">
        <SectionHeader title={<span id="agents-installed">{t("agents.installed")}</span>} />
        <div className="agent-grid">
          {installed.map((agent) => (
            <AgentCard key={agent.id} agent={agent} status={resolveAgentStatus(agent, context)} />
          ))}
        </div>
      </section>

      <section className="console-section" aria-labelledby="agents-upcoming">
        <SectionHeader
          title={<span id="agents-upcoming">{t("agents.planned")}</span>}
          description={t("agents.planned.text")}
        />
        <div className="agent-grid">
          {upcoming.map((agent) => (
            <AgentCard key={agent.id} agent={agent} status={resolveAgentStatus(agent, context)} />
          ))}
        </div>
      </section>
    </>
  );
}
