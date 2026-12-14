"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";
import { Icon } from "@/components/console/IconSprite";
import { navLabelKey, toolSections } from "@/components/console/nav";
import { resolveAgentStatus } from "@/src/lib/agent-status";
import { useFeatures } from "@/src/providers/features-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Sales Agent opened as one tool, laid out like the Desktop app's Sales
 * Operator workspace.
 *
 * It opens as one tab in the bar of open tabs, like a folder. Inside, a header
 * names the agent and its state, and the agent's sections (workflow,
 * conversations, leads, channels, agent setup) are a list on the left with the
 * open section beside it, as in the Desktop's `sales-operator__shell`. Each
 * section keeps the flag and permission it had in the sidebar, so nothing
 * becomes reachable that was not.
 */
export function SalesOperatorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/sales-operator";
  const features = useFeatures();
  const { permissions } = useWorkspace();
  const { connections, status, error, instagramEnabled } = useSalesOperatorChannels();
  const { t } = useI18n();
  const sections = toolSections("Sales Agent", features, permissions);
  const agent = resolveAgentStatus({ channels: connections, status, instagramEnabled, errorCode: error?.code });
  const word = (label: string) => {
    const key = navLabelKey(label);
    return key ? t(key) : label;
  };

  return (
    <AppShell>
      <div className="so-tool">
        <header className="so-tool__head">
          <span className="so-tool__mark" aria-hidden><Icon name="i-agent" size={20} /></span>
          <div className="so-tool__id">
            <small>{t("salesTool.kind")}</small>
            <b>{t("nav.group.salesAgent")}</b>
          </div>
          <span className="so-tool__state" title={t(agent.detail)}>
            <span className={`dot ${agent.tone}`} aria-hidden />
            {t(agent.label)}
          </span>
        </header>

        <div className="so-tool__shell">
          {sections.length > 1 ? (
            <nav className="so-tool__nav" aria-label={t("salesWorkflow.sections")}>
              {sections.map((item) => {
                const active = item.match ? item.match(pathname) : pathname === item.href;
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                    <Icon name={item.icon} size={16} />
                    <span>{word(item.label)}</span>
                  </Link>
                );
              })}
            </nav>
          ) : null}
          <div className="so-tool__main">{children}</div>
        </div>
      </div>
    </AppShell>
  );
}
