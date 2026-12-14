"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";
import { Icon } from "@/components/console/IconSprite";
import { NAV, navLabelKey, toolSections } from "@/components/console/nav";
import type { MessageKey } from "@/src/i18n/keys";
import { useFeatures } from "@/src/providers/features-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

export type AgentState = { label: MessageKey; tone: string; detail: MessageKey };

/**
 * One agent opened as a workspace of its own, as the Desktop app's Sales
 * Operator workspace is.
 *
 * An agent opens as a tab, like a folder. Inside it the workspace's sidebar
 * (Home, Desktop, Members, Billing...) is replaced by the agent's own: a way
 * back to Home and the agent's sections. Workspace pages stay one click away
 * in the tab bar, where Home is pinned first. The page keeps one heading: the
 * agent's name and state.
 *
 * Any agent that the navigation declares as a tool (a NAV group with `tool`)
 * opens this way, so the next agent needs only its NAV entry and its pages.
 */
export function AgentWorkspace({ agent, state, counts = {}, children }: {
  /** The label of the agent's NAV group, such as "Sales Agent". */
  agent: string;
  state: AgentState;
  /** A number to show beside a section, by its address (such as conversations waiting). */
  counts?: Record<string, number>;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const features = useFeatures();
  const { permissions } = useWorkspace();
  const { t } = useI18n();
  const group = NAV.find((candidate) => candidate.label === agent && candidate.tool);
  const sections = toolSections(agent, features, permissions);
  const word = (label: string) => {
    const key = navLabelKey(label);
    return key ? t(key) : label;
  };
  const name = word(agent);
  const isActive = (item: { href: string; match?: (pathname: string) => boolean }) => (item.match ? item.match(pathname) : pathname === item.href);
  // A section can hold pages as tabs, such as the workflow and its settings.
  const tabs = sections.find(isActive)?.tabs ?? [];

  const agentNav = (
    <>
      <Link className="agent-back" href="/workspace">
        <Icon name="i-arrow" size={15} className="ic agent-back__icon" />
        <span>{t("agentWorkspace.back")}</span>
      </Link>

      <div className="agent-id">
        <span className="agent-id__mark" aria-hidden><Icon name={group?.tool?.icon ?? "i-agent"} size={18} /></span>
        <span className="agent-id__name">{name}</span>
      </div>

      <nav className="nav" aria-label={t("agentWorkspace.sections", { agent: name })}>
        {sections.map((item) => {
          const active = isActive(item);
          const count = counts[item.href] ?? 0;
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
              <Icon name={item.icon} />
              <span>{word(item.label)}</span>
              {count > 0 ? <span className="count" aria-label={t("nav.waiting", { count })}>{count}</span> : null}
            </Link>
          );
        })}
      </nav>
    </>
  );

  return (
    <AppShell agentNav={agentNav}>
      <div className="agent-ws">
        <header className="agent-ws__head">
          <h1>{name}</h1>
          <span className={`pill ${state.tone}`} title={t(state.detail)}>{t(state.label)}</span>
        </header>
        {tabs.length > 1 ? (
          <nav className="agent-tabs" aria-label={t("agentWorkspace.tabs")}>
            {tabs.map((tab) => (
              <Link key={tab.href} href={tab.href} className="agent-tabs__tab" aria-current={isActive(tab) ? "page" : undefined}>
                <Icon name={tab.icon} size={15} />
                <span>{word(tab.label)}</span>
              </Link>
            ))}
          </nav>
        ) : null}
        {children}
      </div>
    </AppShell>
  );
}
