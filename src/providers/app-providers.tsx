"use client";

import type { ReactNode } from "react";
import { AccountProvider } from "@/src/providers/account-provider";
import { AuthProvider } from "@/src/providers/auth-provider";
import { BillingProvider } from "@/src/providers/billing-provider";
import { DeviceProvider } from "@/src/providers/device-provider";
import { I18nProvider } from "@/src/providers/i18n-provider";
import { SalesOperatorChannelsProvider } from "@/src/providers/sales-operator-channels-provider";
import { VoiceAgentProvider } from "@/src/providers/voice-agent-provider";
import { WorkspaceProvider } from "@/src/providers/workspace-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AccountProvider>
        {/* Inside the account: the console's language is the person's own, read from their profile. */}
        <I18nProvider>
        <WorkspaceProvider>
          <BillingProvider>
            <DeviceProvider>
              {/* Channels are workspace state, not a Sales Operator detail: the
                  workspace dashboard and Integrations both report on them. The
                  provider self-guards on auth + workspace, so it stays inert
                  for anonymous visitors on the public pages. */}
              <SalesOperatorChannelsProvider>
                {/* Voice Agent's status too: the sidebar lists it only once the workspace has added it. */}
                <VoiceAgentProvider>{children}</VoiceAgentProvider>
              </SalesOperatorChannelsProvider>
            </DeviceProvider>
          </BillingProvider>
        </WorkspaceProvider>
        </I18nProvider>
      </AccountProvider>
    </AuthProvider>
  );
}
