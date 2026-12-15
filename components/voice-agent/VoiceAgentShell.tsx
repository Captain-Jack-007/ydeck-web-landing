"use client";

import type { ReactNode } from "react";
import { AgentWorkspace, type AgentState } from "@/components/console/AgentWorkspace";
import { VoiceAgentNotAdded } from "@/components/voice-agent/AddVoiceAgent";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";

/**
 * Voice Agent opened as a workspace of its own, like Sales Agent: one tab in the bar, its own sidebar with daily
 * work first (overview, test call, calls) and setup under its heading (roles, channels, company knowledge,
 * settings). Each section keeps the permission the server enforces for it. Until the workspace has added Voice
 * Agent, every page offers to add it instead.
 */
export function VoiceAgentShell({ children }: { children: ReactNode }) {
  const { status, load, added } = useVoiceAgent();
  const notAdded = load === "ready" && added === false;
  let state: AgentState = { label: "agents.status.checking", tone: "idle", detail: "voice.state.checkingDetail" };
  if (load === "error") state = { label: "agents.status.unavailable", tone: "idle", detail: "voice.state.unavailableDetail" };
  else if (notAdded) state = { label: "agents.status.notAdded", tone: "idle", detail: "voice.state.notAddedDetail" };
  else if (status && !status.browserTest.available) state = { label: "voice.state.speechSetup", tone: "warn", detail: "voice.state.speechSetupDetail" };
  else if (status) state = { label: "voice.state.testing", tone: "info", detail: "voice.state.testingDetail" };
  return <AgentWorkspace agent="Voice Agent" state={state}>{notAdded ? <VoiceAgentNotAdded /> : children}</AgentWorkspace>;
}
