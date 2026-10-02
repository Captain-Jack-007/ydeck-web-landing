"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, Bot, Building2, Check, ChevronDown, CreditCard, Home, Laptop, LayoutGrid,
  LogOut, Menu, MessagesSquare, Monitor, Plus, Radio, Settings, SlidersHorizontal,
  UserRoundCheck, Users, X,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { groupFor, titleFor, visibleNav } from "@/components/console/nav";
import { resolveAgentStatus } from "@/src/lib/agent-status";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

const ICONS: Record<string, typeof Home> = {
  home: Home, chat: MessagesSquare, lead: UserRoundCheck, radio: Radio,
  sliders: SlidersHorizontal, desktop: Monitor, laptop: Laptop,
  agent: Bot, activity: Activity, members: Users, billing: CreditCard,
};

/**
 * The one layout behind every signed-in screen.
 *
 * Replaces ConsoleShell + ProductTopBar + ConsoleNav, SalesOperatorShell and
 * SettingsShell. Sections pass only their content; the sidebar, workspace
 * switcher, agent status and account menu are identical everywhere, which is
 * what stops the three surfaces drifting apart again.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [drawer, setDrawer] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const wsRef = useRef<HTMLDivElement>(null);
  const acctRef = useRef<HTMLDivElement>(null);

  const { user, signOut } = useAuth();
  const { workspace, workspaces, selectWorkspace } = useWorkspace();
  const { summary } = useBilling();
  const { connections, status: channelsStatus, instagramEnabled } = useSalesOperatorChannels();

  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled });

  useEffect(() => { setDrawer(false); setWsOpen(false); setAcctOpen(false); }, [pathname]);

  useEffect(() => {
    if (!drawer && !wsOpen && !acctOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drawer) { setDrawer(false); burgerRef.current?.focus(); }
      setWsOpen(false);
      setAcctOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (wsOpen && !wsRef.current?.contains(target)) setWsOpen(false);
      if (acctOpen && !acctRef.current?.contains(target)) setAcctOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [drawer, wsOpen, acctOpen]);

  const planName = summary?.subscription.planName ?? summary?.subscription.planKey ?? "Free";
  // Role arrives lowercase from the API; it reads as a label here, not a value.
  const rawRole = workspace?.role ?? null;
  const role = rawRole ? rawRole.charAt(0).toUpperCase() + rawRole.slice(1) : null;
  const email = user?.primaryEmail ?? "";
  const name = user?.displayName?.trim() || email || "Your account";
  const initial = (workspace?.name ?? name).trim().charAt(0).toUpperCase();
  const group = groupFor(pathname);

  const sidebar = (
    <>
      <Link className="ap-brand" href="/workspace" aria-label="YDeck home">
        <Logo size={26} />
      </Link>

      <div className="ap-ws-wrap" ref={wsRef}>
        <button
          className="ap-ws"
          type="button"
          aria-haspopup="menu"
          aria-expanded={wsOpen}
          onClick={() => setWsOpen((v) => !v)}
        >
          <span className="ap-ws__av" aria-hidden>{initial}</span>
          <span className="ap-ws__txt">
            <b>{workspace?.name ?? "Workspace"}</b>
            <small>{planName} plan{role ? ` · ${role}` : ""}</small>
          </span>
          <ChevronDown aria-hidden size={15} />
        </button>

        {wsOpen ? (
          <div className="ap-pop" role="menu" aria-label="Switch workspace">
            {workspaces.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={item.id === workspace?.id}
                onClick={() => { void selectWorkspace(item.id); setWsOpen(false); }}
              >
                <span className="ap-ws__av ap-ws__av--sm" aria-hidden>{item.name.charAt(0).toUpperCase()}</span>
                <span><b>{item.name}</b><small>{item.type === "organization" ? "Business" : "Personal"}</small></span>
                {item.id === workspace?.id ? <Check aria-hidden size={15} /> : null}
              </button>
            ))}
            <Link className="ap-pop__foot" href="/settings/access" role="menuitem">
              <Plus aria-hidden size={15} /> Workspace access
            </Link>
          </div>
        ) : null}
      </div>

      <nav className="ap-nav" aria-label="Console">
        {visibleNav().map((grp, index) => (
          <div key={grp.label ?? `g${index}`}>
            {grp.label ? <h6>{grp.label}</h6> : null}
            {grp.items.map((item) => {
              const Icon = ICONS[item.icon] ?? LayoutGrid;
              const active = item.match ? item.match(pathname) : pathname === item.href;
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                  <Icon aria-hidden size={17} />
                  {item.label}
                  {item.planned ? <span className="ap-nx">Next</span> : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Derived from live channel state — the one place a manager can see what
          the agent is doing without opening a page. */}
      <div className="ap-foot">
        <b><span className={`ap-dot ap-dot--${agent.tone}`} aria-hidden /> Sales Agent · {agent.label}</b>
        <p>{agent.detail}</p>
      </div>
    </>
  );

  return (
    <div className={`ap${drawer ? " ap--drawer" : ""}`}>
      {drawer ? <div className="ap-scrim" role="presentation" onMouseDown={() => setDrawer(false)} /> : null}

      <aside className="ap-side" aria-label="Console navigation">{sidebar}</aside>

      <div className="ap-main">
        <header className="ap-top">
          <button
            ref={burgerRef}
            className="ap-burger"
            type="button"
            aria-expanded={drawer}
            aria-label={drawer ? "Close menu" : "Open menu"}
            onClick={() => setDrawer((v) => !v)}
          >
            {drawer ? <X aria-hidden size={19} /> : <Menu aria-hidden size={19} />}
          </button>

          <div className="ap-title">
            {group ? <div className="ap-crumb">{group}</div> : null}
            <h1>{titleFor(pathname)}</h1>
          </div>

          <div className="ap-top__end" ref={acctRef}>
            <button
              className="ap-acct"
              type="button"
              aria-haspopup="menu"
              aria-expanded={acctOpen}
              aria-label={`Account menu for ${name}`}
              onClick={() => setAcctOpen((v) => !v)}
            >
              <span className="ap-acct__av" aria-hidden>{name.charAt(0).toUpperCase()}</span>
            </button>

            {acctOpen ? (
              <div className="ap-pop ap-pop--right" role="menu" aria-label="Account">
                <div className="ap-pop__id">
                  <b>{name}</b>
                  {email ? <small>{email}</small> : null}
                </div>
                <Link href="/settings/profile" role="menuitem"><Settings aria-hidden size={16} /> Profile</Link>
                <Link href="/settings/security" role="menuitem"><Building2 aria-hidden size={16} /> Security</Link>
                <Link href="/settings/account" role="menuitem"><Users aria-hidden size={16} /> Account &amp; data</Link>
                <button type="button" role="menuitem" className="ap-pop__out" onClick={() => void signOut()}>
                  <LogOut aria-hidden size={16} /> Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main className="ap-content">{children}</main>
      </div>
    </div>
  );
}
