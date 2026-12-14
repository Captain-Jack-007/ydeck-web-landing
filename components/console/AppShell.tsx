"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icon, IconSprite } from "@/components/console/IconSprite";
import { WorkspaceTabsBar } from "@/components/console/WorkspaceTabsBar";
import { SETTINGS_HREF, isSettingsPath, navLabelKey, settingsSections, visibleNav } from "@/components/console/nav";
import { useI18n } from "@/src/providers/i18n-provider";
import { resolveAgentStatus } from "@/src/lib/agent-status";
import { workspaceDisplayName, workspaceInitials } from "@/src/lib/workspace-name";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * The console shell.
 *
 * The open tabs run across the top of the whole window, above every sidebar,
 * as in a desktop app: Home is pinned first and each agent opens as a tab of
 * its own. Below the tabs, each tab has its own sidebar. Home's sidebar lists
 * Home and the agents; an agent's sidebar lists only that agent's sections
 * (AgentWorkspace). Settings (the account, the workspace and Desktop pages) is
 * a page of its own with its own sidebar, opened from the short profile menu
 * at the bottom of every sidebar, as Claude and ChatGPT do.
 *
 * There is no top-bar search: there is no search endpoint, and a box that does
 * nothing is worse than no box.
 */
export function AppShell({ children, agentNav }: {
  children: ReactNode;
  /**
   * Inside an agent, its own navigation takes the sidebar's place: the agent
   * is a workspace of its own, opened as a tab. Home is the pinned first tab.
   */
  agentNav?: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const [sideOpen, setSideOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const [settingsQuery, setSettingsQuery] = useState("");
  const menuRef = useRef<HTMLButtonElement>(null);
  const meRef = useRef<HTMLDivElement>(null);
  const meBtnRef = useRef<HTMLButtonElement>(null);
  const mePopRef = useRef<HTMLDivElement>(null);
  const [mePlace, setMePlace] = useState<CSSProperties | null>(null);

  const { user, signOut } = useAuth();
  const { workspace, workspaces, selectWorkspace, permissions } = useWorkspace();
  const { summary } = useBilling();
  const { connections, status: channelsStatus, instagramEnabled, overview, error: channelsError } = useSalesOperatorChannels();
  const { t, locale } = useI18n();
  /** A navigation word in the person's language; one the dictionary does not have stays as written. */
  const word = (label: string | null | undefined) => {
    const key = navLabelKey(label);
    return key ? t(key) : label ?? "";
  };

  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled, errorCode: channelsError?.code });
  // Conversations a person still has to answer, from the overview endpoint.
  const waiting = overview?.waitingForManager ?? 0;

  useEffect(() => { setSideOpen(false); setMeOpen(false); }, [pathname]);

  useEffect(() => {
    if (!sideOpen && !meOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (meOpen) { setMeOpen(false); return; }
      if (sideOpen) { setSideOpen(false); menuRef.current?.focus(); }
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (meOpen && !meRef.current?.contains(target) && !mePopRef.current?.contains(target)) setMeOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [sideOpen, meOpen]);

  // The profile menu floats above the page, outside the sidebar, so the
  // sidebar's edge never cuts it. It opens upward from the profile button,
  // at least as wide as the sidebar.
  useLayoutEffect(() => {
    if (!meOpen) { setMePlace(null); return; }
    const place = () => {
      const button = meBtnRef.current;
      if (!button) return;
      const box = button.getBoundingClientRect();
      const width = Math.min(Math.max(box.width, 280), window.innerWidth - box.left - 12);
      setMePlace({ left: box.left, bottom: window.innerHeight - box.top + 8, width });
    };
    place();
    // Follow the button if the window resizes or the sidebar scrolls.
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [meOpen]);

  const planName = summary?.subscription.planName ?? summary?.subscription.planKey ?? "Free";
  const role = t(workspace?.role === "member" ? "shell.role.member" : "shell.role.owner");
  const email = user?.primaryEmail ?? "";
  const personName = user?.displayName?.trim() || email || t("shell.yourAccount");
  const wsName = workspaceDisplayName(workspace, user);
  const groups = visibleNav(permissions);
  const isActive = (item: { href: string; match?: (pathname: string) => boolean }) => (item.match ? item.match(pathname) : pathname === item.href);

  const homeNav = (
    <nav className="nav" aria-label={t("shell.navigation")}>
      {groups.filter((group) => !group.tool && !group.place).flatMap((group) => group.items).map((item) => (
        <Link key={item.href} href={item.href} aria-current={isActive(item) ? "page" : undefined}>
          <Icon name={item.icon} />
          <span>{word(item.label)}</span>
        </Link>
      ))}

      <h6>{t("nav.agents")}</h6>
      {groups.filter((group) => group.tool).map((group) => {
        // One agent, one entry: it opens in its own tab, with its own sidebar.
        const tool = group.tool!;
        const hasInbox = group.items.some((item) => item.href === "/sales-operator/conversations");
        return (
          <Link key={tool.href} href={tool.href} aria-current={tool.match(pathname) ? "page" : undefined}>
            <Icon name={tool.icon} />
            <span>{word(group.label)}</span>
            {hasInbox && waiting > 0
              ? <span className="count" aria-label={t("nav.waiting", { count: waiting })}>{waiting}</span>
              : <span className={`dot ${agent.tone}`} role="img" aria-label={t(agent.label)} title={t(agent.label)} />}
          </Link>
        );
      })}
      <Link href="/agents" aria-current={pathname === "/agents" ? "page" : undefined}>
        <Icon name="i-plus" />
        <span>{t("nav.addAgent")}</span>
      </Link>
    </nav>
  );

  // Every page of Settings shares one sidebar: a search, who you are, then
  // its sections in groups. Each section is a page of its own.
  const query = settingsQuery.trim().toLocaleLowerCase(locale);
  const settingsGroups = settingsSections(permissions)
    .map((group) => ({
      ...group,
      items: query
        ? group.items.filter((item) => (
          [word(item.label), group.label ? word(group.label) : ""].some((text) => text.toLocaleLowerCase(locale).includes(query))
        ))
        : group.items,
    }))
    .filter((group) => group.items.length > 0);
  const settingsNav = !agentNav && isSettingsPath(pathname) ? (
    <>
      <label className="set-search">
        <Icon name="i-search" size={16} />
        <input
          type="search"
          value={settingsQuery}
          placeholder={t("settings.search")}
          aria-label={t("settings.search")}
          onChange={(event) => setSettingsQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Escape" && settingsQuery) { event.stopPropagation(); setSettingsQuery(""); } }}
        />
      </label>
      <Link className="set-me" href="/settings/profile" aria-current={pathname === "/settings/profile" ? "page" : undefined}>
        <span className="me-av">{workspaceInitials(personName)}</span>
        <span className="set-me__text">
          <b>{personName}</b>
          <small>{wsName} · {planName}</small>
        </span>
      </Link>
      <nav className="nav" aria-label={t("nav.settings")}>
        {settingsGroups.map((group, index) => (
          <Fragment key={group.label ?? index}>
            {group.label ? <h6>{word(group.label)}</h6> : null}
            {group.items.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isActive(item) ? "page" : undefined}>
                <Icon name={item.icon} />
                <span>{word(item.label)}</span>
              </Link>
            ))}
          </Fragment>
        ))}
        {settingsGroups.length === 0 ? <p className="set-none">{t("settings.searchEmpty")}</p> : null}
      </nav>
    </>
  ) : null;
  const ownNav = agentNav ?? settingsNav;

  return (
    <div className={`console${sideOpen ? " side-open" : ""}`}>
      <IconSprite />

      <header className="top">
        <Link className="brand" href="/workspace" aria-label="ydeck home">
          <svg className="sym" aria-hidden><use href="#sym" /></svg>
          <svg className="wm" viewBox="-12 -40 538 180" aria-hidden><use href="#wm" /></svg>
        </Link>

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
            below has the one heading. */}
        <WorkspaceTabsBar />
      </header>

      <aside className={`side${ownNav ? " side--agent" : ""}`} aria-label={agentNav ? t("agentWorkspace.navigation") : settingsNav ? t("nav.settings") : t("shell.navigation")}>
        {ownNav ?? homeNav}

        <div className="me-wrap" ref={meRef}>
          <button
            ref={meBtnRef}
            className="me-btn"
            type="button"
            aria-haspopup="true"
            aria-expanded={meOpen}
            aria-label={t("shell.accountMenu", { name: personName })}
            onClick={() => setMeOpen((open) => !open)}
          >
            <span className="me-av">{workspaceInitials(personName)}</span>
            <span className="ws-txt">
              <b>{personName}</b>
              <small>{wsName} · {t("shell.plan", { plan: planName, role })}</small>
            </span>
            <Icon name="i-chev" style={{ color: "var(--muted)" }} />
          </button>
        </div>
      </aside>

      {/* The profile menu sits outside the sidebar, so the sidebar's edge never cuts it. */}
      {meOpen && mePlace ? (
        <div ref={mePopRef} className="pop me-pop" role="menu" aria-label={t("shell.yourAccount")} style={mePlace}>
          <div className="who"><b>{personName}</b><span title={email}>{email}</span></div>
          <hr />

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
                onClick={() => { void selectWorkspace(item.id); setMeOpen(false); }}
              >
                <span className="ws-av" style={{ width: 26, height: 26, fontSize: 11 }}>{workspaceInitials(name)}</span>
                <span>{name}<small>{t(item.type === "organization" ? "shell.workspace.business" : "shell.workspace.personal")}</small></span>
                {item.id === workspace?.id ? <span className="chk"><Icon name="i-check" /></span> : null}
              </button>
            );
          })}

          <hr />
          {/* Everything else is on the Settings page, so this menu stays short. */}
          <Link className="pi" href={SETTINGS_HREF} role="menuitem" aria-current={isSettingsPath(pathname) ? "page" : undefined}>
            <Icon name="i-gear" />{t("nav.settings")}
          </Link>
          <hr />
          <button className="pi" type="button" onClick={() => void signOut()}>
            <Icon name="i-out" />{t("shell.signOut")}
          </button>
        </div>
      ) : null}

      {sideOpen ? <div className="scrim" role="presentation" onMouseDown={() => setSideOpen(false)} /> : null}

      <main className="view" tabIndex={-1}>
        <div className="view-in">{children}</div>
      </main>
    </div>
  );
}
