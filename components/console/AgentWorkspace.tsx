"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";
import { Icon } from "@/components/console/IconSprite";
import { NAV, navLabelKey, toolSections } from "@/components/console/nav";
import type { MessageKey } from "@/src/i18n/keys";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

export type AgentState = { label: MessageKey; tone: string; detail: MessageKey };

/**
 * One agent opened as a workspace of its own, as the Desktop app's Sales
 * Operator workspace is.
 *
 * An agent opens as a tab. Inside it the agent has its own sidebar, separate
 * from Home's: the agent's name and state, then every section of the agent in
 * one list, daily work first and setup under its own heading. There is no way
 * "back" in the sidebar and no second row of tabs: Home is the pinned first tab
 * above, and the workspace pages are in the profile menu.
 *
 * The page shows where you are as one line, the agent then the section, which
 * is the page's heading; each section brings its own cards below it.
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
  const { permissions } = useWorkspace();
  const { t } = useI18n();
  const group = NAV.find((candidate) => candidate.label === agent && candidate.tool);
  const sections = toolSections(agent, permissions);
  const word = (label: string) => {
    const key = navLabelKey(label);
    return key ? t(key) : label;
  };
  const name = word(agent);
  const isActive = (item: { href: string; match?: (pathname: string) => boolean }) => (item.match ? item.match(pathname) : pathname === item.href);
  const current = sections.find(isActive);

  const agentNav = (
    <>
      <div className="agent-id">
        <span className="agent-id__mark" aria-hidden><Icon name={group?.tool?.icon ?? "i-agent"} size={18} /></span>
        <span className="agent-id__text">
          <span className="agent-id__name">{name}</span>
          <span className={`pill ${state.tone}`} title={t(state.detail)}>{t(state.label)}</span>
        </span>
      </div>

      <nav className="nav" aria-label={t("agentWorkspace.sections", { agent: name })}>
        {sections.map((item) => {
          const count = counts[item.href] ?? 0;
          return (
            <Fragment key={item.href}>
              {item.heading ? <h6>{word(item.heading)}</h6> : null}
              <Link href={item.href} aria-current={isActive(item) ? "page" : undefined}>
                <Icon name={item.icon} />
                <span>{word(item.label)}</span>
                {count > 0 ? <span className="count" aria-label={t("nav.waiting", { count })}>{count}</span> : null}
              </Link>
            </Fragment>
          );
        })}
      </nav>
    </>
  );

  return (
    <AppShell agentNav={agentNav}>
      <div className="agent-ws">
        <header className="agent-ws__head">
          <span className="agent-ws__agent">{name}</span>
          {current ? (
            <>
              <Icon name="i-chev" size={14} className="ic agent-ws__sep" />
              <h1>{word(current.label)}</h1>
            </>
          ) : <h1>{name}</h1>}
        </header>
        {children}
      </div>
    </AppShell>
  );
}
