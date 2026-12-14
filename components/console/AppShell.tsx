"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, IconSprite } from "@/components/console/IconSprite";
import { WorkspaceTabsBar } from "@/components/console/WorkspaceTabsBar";
import { navLabelKey, visibleNav } from "@/components/console/nav";
import { LOCALES, LOCALE_NAMES } from "@/src/i18n/locales";
import { useFeatures } from "@/src/providers/features-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { resolveAgentStatus } from "@/src/lib/agent-status";
import { workspaceDisplayName, workspaceInitials } from "@/src/lib/workspace-name";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * The console shell, ported from docs/redesign/ydeck-console.html.
 *
 * Same elements, same nesting, same class names as the mock's shell markup and
 * its renderShell(). The mock is the source for layout, so this is a port, not
 * an interpretation: the visual diff gate compares the two directly, and a
 * structural difference here would show up on every screen at once.
 *
 * The one element deliberately absent is the top-bar search. There is no search
 * endpoint, and a box that does nothing is worse than no box; the diff gate
 * excludes that region.
 *
 * Since the console redesign the top bar holds the open tabs and the account
 * menu only, and each page brings its own top-level heading. The mock still has a title in
 * the bar, so the diff gate against it reports the bar as changed.
 */
export function AppShell({ children, agentNav }: {
  children: ReactNode;
  /**
   * Inside an agent, its own navigation takes the sidebar's place: the agent
   * is a workspace of its own, opened as a tab, and the workspace's pages stay
   * one click away in the tab bar (Home is pinned first). See AgentWorkspace.
   */
  agentNav?: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const [sideOpen, setSideOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const wsRef = useRef<HTMLDivElement>(null);
  const meRef = useRef<HTMLDivElement>(null);

  const { user, signOut } = useAuth();
  const { workspace, workspaces, selectWorkspace, permissions } = useWorkspace();
  const { summary } = useBilling();
  const { connections, status: channelsStatus, instagramEnabled, overview, error: channelsError } = useSalesOperatorChannels();
  const features = useFeatures();
  const { t, locale, setLocale } = useI18n();
  /** A navigation word in the person's language; one the dictionary does not have stays as written. */
  const word = (label: string | null | undefined) => {
    const key = navLabelKey(label);
    return key ? t(key) : label ?? "";
  };

  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled, errorCode: channelsError?.code });
  // Conversations a person still has to answer, from the overview endpoint.
  const waiting = overview?.waitingForManager ?? 0;

  useEffect(() => { setSideOpen(false); setWsOpen(false); setMeOpen(false); }, [pathname]);

  useEffect(() => {
    if (!sideOpen && !wsOpen && !meOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (sideOpen) { setSideOpen(false); menuRef.current?.focus(); }
      setWsOpen(false);
      setMeOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (wsOpen && !wsRef.current?.contains(target)) setWsOpen(false);
      if (meOpen && !meRef.current?.contains(target)) setMeOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [sideOpen, wsOpen, meOpen]);

  const planName = summary?.subscription.planName ?? summary?.subscription.planKey ?? "Free";
  const role = t(workspace?.role === "member" ? "shell.role.member" : "shell.role.owner");
  const email = user?.primaryEmail ?? "";
  const personName = user?.displayName?.trim() || email || t("shell.yourAccount");
  const wsName = workspaceDisplayName(workspace, user);

  return (
    <div className={`console${sideOpen ? " side-open" : ""}`}>
      <IconSprite />

      <aside className={`side${agentNav ? " side--agent" : ""}`} aria-label={agentNav ? t("agentWorkspace.navigation") : t("shell.navigation")}>
        <Link className="brand" href="/workspace" aria-label="ydeck home">
          <svg className="sym" aria-hidden><use href="#sym" /></svg>
          <svg className="wm" viewBox="-12 -40 538 180" aria-hidden><use href="#wm" /></svg>
        </Link>

        {agentNav ?? (
          <>
        <div className="ws-wrap" ref={wsRef}>
          <button
            className="ws"
            type="button"
            aria-haspopup="true"
            aria-expanded={wsOpen}
            onClick={() => setWsOpen((open) => !open)}
          >
            <span className="ws-av">{workspaceInitials(wsName)}</span>
            <span className="ws-txt">
              <b>{wsName}</b>
              <small>{t("shell.plan", { plan: planName, role })}</small>
            </span>
            <Icon name="i-chev" style={{ color: "var(--muted)" }} />
          </button>

          {wsOpen ? (
            <div className="pop" role="menu" aria-label={t("shell.workspaces")}>
              <div className="ph">{t("shell.workspaces")}</div>
              {workspaces.map((item) => {
                const name = workspaceDisplayName(item, user);
                return (
                  <button
                    key={item.id}
                    className="pi"
                    type="button"
                    role="menuitemradio"
                    aria-checked={item.id === workspace?.id}
                    onClick={() => { void selectWorkspace(item.id); setWsOpen(false); }}
                  >
                    <span className="ws-av" style={{ width: 26, height: 26, fontSize: 11 }}>
                      {workspaceInitials(name)}
                    </span>
                    <span>{name}<small>{t(item.type === "organization" ? "shell.workspace.business" : "shell.workspace.personal")}</small></span>
                    {item.id === workspace?.id ? <span className="chk"><Icon name="i-check" /></span> : null}
                  </button>
                );
              })}
              <hr />
              <Link className="pi" href="/settings/access" role="menuitem">
                <Icon name="i-plus" />{t("shell.workspaceAccess")}
              </Link>
            </div>
          ) : null}
        </div>

        <nav className="nav" aria-label="Main">
          {visibleNav(features, permissions).map((group, index) => (
            <div key={group.label ?? `g${index}`} style={{ display: "contents" }}>
              {group.tool ? (() => {
                // One agent, one entry: its sections open inside the tool.
                const tool = group.tool;
                const active = tool.match(pathname);
                return (
                  <Link key={tool.href} href={tool.href} aria-current={active ? "page" : undefined}>
                    <Icon name={tool.icon} />
                    <span>{word(group.label)}</span>
                    {group.items.some((item) => item.href === "/sales-operator/conversations") && waiting > 0 ? (
                      <span className="count" aria-label={t("nav.waiting", { count: waiting })}>{waiting}</span>
                    ) : null}
                  </Link>
                );
              })() : null}
              {!group.tool && group.label ? <h6>{word(group.label)}</h6> : null}
              {!group.tool && group.items.map((item) => {
                const active = item.match ? item.match(pathname) : pathname === item.href;
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                    <Icon name={item.icon} />
                    <span>{word(item.label)}</span>
                    {item.href === "/sales-operator/conversations" && waiting > 0 ? (
                      <span className="count" aria-label={t("nav.waiting", { count: waiting })}>{waiting}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
          </>
        )}

        <div className="side-foot">
          <b><span className={`dot ${agent.tone}`} />{t("status.line", { status: t(agent.label) })}</b>
          {t(agent.detail)}
        </div>
      </aside>

      {sideOpen ? <div className="scrim" role="presentation" onMouseDown={() => setSideOpen(false)} /> : null}

      <div className="main">
        <header className="top">
          <button
            ref={menuRef}
            className="icon-btn menu-btn"
            type="button"
            aria-label={t("shell.openNavigation")}
            aria-expanded={sideOpen}
            onClick={() => setSideOpen((open) => !open)}
          >
            <Icon name={sideOpen ? "i-x" : "i-menu"} />
          </button>

          {/* The open tabs are the bar: they say where you are, and the page
              below has the one heading. A title here repeated the tab and the
              page heading on every screen. */}
          <WorkspaceTabsBar />

          <div className="top-end">
            <div className="um-wrap" ref={meRef}>
              <button
                className="me"
                type="button"
                aria-haspopup="true"
                aria-expanded={meOpen}
                aria-label={t("shell.accountMenu", { name: personName })}
                onClick={() => setMeOpen((open) => !open)}
              >
                {workspaceInitials(personName)}
              </button>

              {meOpen ? (
                <div className="pop" role="menu" aria-label={t("shell.yourAccount")}>
                  <div className="who"><b>{personName}</b><span>{email}</span></div>
                  <hr />
                  <Link className="pi" href="/settings/profile" role="menuitem"><Icon name="i-user" />{t("shell.profile")}</Link>
                  <Link className="pi" href="/settings/security" role="menuitem"><Icon name="i-shield" />{t("shell.security")}</Link>
                  <Link className="pi" href="/settings/account" role="menuitem"><Icon name="i-gear" />{t("shell.accountData")}</Link>
                  <hr />
                  {/* The console's language. Each is named in itself: someone
                      looking for theirs may not read the one in use. Saved to
                      the profile, so it follows the person to another device. */}
                  <div className="ph"><Icon name="i-globe" size={13} /> {t("shell.language")}</div>
                  <div className="lang-pick" role="group" aria-label={t("shell.language")}>
                    {LOCALES.map((code) => (
                      <button
                        key={code}
                        className="pi"
                        type="button"
                        role="menuitemradio"
                        aria-checked={locale === code}
                        lang={code}
                        onClick={() => setLocale(code)}
                      >
                        <span>{LOCALE_NAMES[code]}</span>
                        {locale === code ? <span className="chk"><Icon name="i-check" /></span> : null}
                      </button>
                    ))}
                  </div>
                  <hr />
                  <button className="pi" type="button" onClick={() => void signOut()}>
                    <Icon name="i-out" />{t("shell.signOut")}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="view" tabIndex={-1}>
          <div className="view-in">{children}</div>
        </main>
      </div>
    </div>
  );
}
