"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, IconSprite } from "@/components/console/IconSprite";
import { groupFor, titleFor, visibleNav } from "@/components/console/nav";
import { useFeatures } from "@/src/providers/features-provider";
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
 */
export function AppShell({ children }: { children: ReactNode }) {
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
  const { connections, status: channelsStatus, instagramEnabled, overview } = useSalesOperatorChannels();
  const features = useFeatures();

  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled });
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
  const role = workspace?.role === "member" ? "Member" : "Owner";
  const email = user?.primaryEmail ?? "";
  const personName = user?.displayName?.trim() || email || "Your account";
  const wsName = workspaceDisplayName(workspace, user);

  return (
    <div className={`console${sideOpen ? " side-open" : ""}`}>
      <IconSprite />

      <aside className="side" aria-label="Workspace navigation">
        <Link className="brand" href="/workspace" aria-label="ydeck home">
          <svg className="sym" aria-hidden><use href="#sym" /></svg>
          <svg className="wm" viewBox="-12 -40 538 180" aria-hidden><use href="#wm" /></svg>
        </Link>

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
              <small>{planName} plan · {role}</small>
            </span>
            <Icon name="i-chev" style={{ color: "var(--muted)" }} />
          </button>

          {wsOpen ? (
            <div className="pop" role="menu" aria-label="Workspaces">
              <div className="ph">Workspaces</div>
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
                    <span>{name}<small>{item.type === "organization" ? "Business" : "Personal"}</small></span>
                    {item.id === workspace?.id ? <span className="chk"><Icon name="i-check" /></span> : null}
                  </button>
                );
              })}
              <hr />
              <Link className="pi" href="/settings/access" role="menuitem">
                <Icon name="i-plus" />Workspace access
              </Link>
            </div>
          ) : null}
        </div>

        <nav className="nav" aria-label="Main">
          {visibleNav(features, permissions).map((group, index) => (
            <div key={group.label ?? `g${index}`} style={{ display: "contents" }}>
              {group.label ? <h6>{group.label}</h6> : null}
              {group.items.map((item) => {
                const active = item.match ? item.match(pathname) : pathname === item.href;
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                    {item.href === "/sales-operator/conversations" && waiting > 0 ? (
                      <span className="count" aria-label={`${waiting} waiting`}>{waiting}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="side-foot">
          <b><span className={`dot ${agent.tone}`} />Sales Agent · {agent.label}</b>
          {agent.detail}
        </div>
      </aside>

      {sideOpen ? <div className="scrim" role="presentation" onMouseDown={() => setSideOpen(false)} /> : null}

      <div className="main">
        <header className="top">
          <button
            ref={menuRef}
            className="icon-btn menu-btn"
            type="button"
            aria-label="Open navigation"
            aria-expanded={sideOpen}
            onClick={() => setSideOpen((open) => !open)}
          >
            <Icon name={sideOpen ? "i-x" : "i-menu"} />
          </button>

          <div>
            <div className="crumb">{groupFor(pathname)}</div>
            <h1>{titleFor(pathname)}</h1>
          </div>

          <div className="top-end">
            <div className="um-wrap" ref={meRef}>
              <button
                className="me"
                type="button"
                aria-haspopup="true"
                aria-expanded={meOpen}
                aria-label={`Account menu for ${personName}`}
                onClick={() => setMeOpen((open) => !open)}
              >
                {workspaceInitials(personName)}
              </button>

              {meOpen ? (
                <div className="pop" role="menu" aria-label="Account">
                  <div className="who"><b>{personName}</b><span>{email}</span></div>
                  <hr />
                  <Link className="pi" href="/settings/profile" role="menuitem"><Icon name="i-user" />Profile</Link>
                  <Link className="pi" href="/settings/security" role="menuitem"><Icon name="i-shield" />Security</Link>
                  <Link className="pi" href="/settings/account" role="menuitem"><Icon name="i-gear" />Account &amp; data</Link>
                  <hr />
                  <button className="pi" type="button" onClick={() => void signOut()}>
                    <Icon name="i-out" />Sign out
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
