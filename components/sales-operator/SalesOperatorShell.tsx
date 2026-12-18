"use client";

import type { ReactNode } from "react";
import { AgentWorkspace } from "@/components/console/AgentWorkspace";
import { resolveAgentStatus } from "@/src/lib/agent-status";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";

/**
 * Sales Agent opened as a workspace of its own, laid out like the Desktop
 * app's Sales Operator workspace.
 *
 * It opens as one tab in the bar of open tabs, like a folder. Inside, the
 * sidebar is the agent's own (a way back to Home and its sections: workflow,
 * conversations, leads, channels, agent setup) in place of the workspace's,
 * and the page's heading names the agent and its state. Each section keeps
 * the flag and permission it had in the sidebar, so nothing becomes reachable
 * that was not.
 */
export function SalesOperatorShell({ children }: { children: ReactNode }) {
  const { connections, status, error, instagramEnabled, overview } = useSalesOperatorChannels();
  const agent = resolveAgentStatus({ channels: connections, status, instagramEnabled, errorCode: error?.code });
  // Conversations a person still has to answer, from the overview endpoint.
  const waiting = overview?.waitingForManager ?? 0;

  return (
    <AgentWorkspace
      agent="Sales Agent"
      state={{ label: agent.label, tone: agent.tone, detail: agent.detail }}
      counts={{ "/sales-operator/conversations": waiting }}
    >
      {children}
    </AgentWorkspace>
  );
}
