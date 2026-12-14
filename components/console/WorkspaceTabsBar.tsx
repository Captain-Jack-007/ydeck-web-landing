"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Icon } from "@/components/console/IconSprite";
import { NAV, groupFor, navLabelKey, newTabChoices, titleFor } from "@/components/console/nav";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import {
  HOME_HREF,
  HOME_TAB_ID,
  INITIAL_TABS,
  closeOtherTabs,
  closeTab,
  moveTab,
  openRoute,
  parseSavedTabs,
  tabFor,
  tabsStorageKey,
  type WorkspaceTab,
  type WorkspaceTabsState,
} from "@/src/lib/workspace-tabs";

/**
 * The bar of open tabs above every console page, ported from the Desktop app's
 * WorkspaceTabsBar.
 *
 * It sits in the console's top bar. Home is the parent workflow and is pinned
 * first. Opening an agent or a page opens it as a tab, like a folder; an agent's tab keeps whichever of its
 * sections you were in. Tabs can be closed, dragged into another order and
 * found from the list on the right, and they are kept per workspace in this
 * browser, so they are still there after a reload.
 */
export function WorkspaceTabsBar() {
  const pathname = usePathname() ?? HOME_HREF;
  const router = useRouter();
  const { workspace, permissions } = useWorkspace();
  const { t } = useI18n();
  const workspaceId = workspace?.id ?? null;
  const [state, setState] = useState<WorkspaceTabsState>(INITIAL_TABS);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [newLeft, setNewLeft] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const newBtnRef = useRef<HTMLButtonElement>(null);
  const newPopRef = useRef<HTMLDivElement>(null);

  const word = (label: string | null | undefined) => {
    const key = navLabelKey(label);
    return key ? t(key) : label ?? "";
  };

  // Read this workspace's saved tabs once, then open the page being shown.
  useEffect(() => {
    if (!workspaceId) return;
    let saved = INITIAL_TABS;
    try { saved = parseSavedTabs(window.localStorage.getItem(tabsStorageKey(workspaceId))); } catch { /* storage blocked */ }
    setState(openRoute(saved, pathname));
    setLoadedFor(workspaceId);
    // Only on a workspace change; page changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);

  useEffect(() => {
    if (loadedFor !== workspaceId) return;
    setState((current) => openRoute(current, pathname));
  }, [pathname, loadedFor, workspaceId]);

  useEffect(() => {
    if (!workspaceId || loadedFor !== workspaceId) return;
    try { window.localStorage.setItem(tabsStorageKey(workspaceId), JSON.stringify(state)); } catch { /* storage full or blocked */ }
  }, [state, workspaceId, loadedFor]);

  useEffect(() => {
    if (!listOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setListOpen(false); };
    const onClick = (event: MouseEvent) => {
      if (!listRef.current?.contains(event.target as Node)) setListOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [listOpen]);

  // The "+" menu closes on Escape, on a click outside it, and on any page change.
  useEffect(() => {
    if (!newOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setNewOpen(false); };
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!newPopRef.current?.contains(target) && !newBtnRef.current?.contains(target)) setNewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [newOpen]);

  useEffect(() => { setNewOpen(false); }, [pathname]);

  const toggleNew = () => {
    // The menu is drawn outside the scrolling list of tabs, which would clip
    // it, so it is placed under the button by hand.
    const bar = barRef.current?.getBoundingClientRect();
    const button = newBtnRef.current?.getBoundingClientRect();
    if (bar && button) setNewLeft(Math.max(0, Math.min(button.left - bar.left, bar.width - 280)));
    setListOpen(false);
    setNewOpen((open) => !open);
  };

  const display = (tab: WorkspaceTab) => {
    const path = tab.href;
    if (tab.kind === "home") return { title: t("nav.home"), meta: t("tabs.meta.home"), icon: "i-home" };
    if (tab.kind === "settings") return { title: t("nav.settings"), meta: word(titleFor(path)), icon: "i-gear" };
    if (tab.kind === "agent") {
      const group = NAV.find((candidate) => candidate.tool?.match(path));
      return { title: word(group?.label ?? groupFor(path)), meta: word(titleFor(path)), icon: "i-agent" };
    }
    const item = NAV.flatMap((group) => group.items).find((candidate) => (candidate.match ? candidate.match(path) : candidate.href === path));
    return { title: word(titleFor(path)), meta: word(groupFor(path)) || t("tabs.meta.page"), icon: item?.icon ?? "i-info" };
  };

  const close = (id: string) => {
    const result = closeTab(state, id);
    setState(result.state);
    if (result.go) router.push(result.go);
  };

  const onDrop = (event: DragEvent, index: number) => {
    event.preventDefault();
    if (dragId) setState((current) => moveTab(current, dragId, index));
    setDragId(null);
  };

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.tabs.filter((tab) => {
      if (!needle) return true;
      const shown = display(tab);
      return `${shown.title} ${shown.meta}`.toLowerCase().includes(needle);
    });
    // display reads only t and the tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, state.tabs, t]);

  return (
    <div className="wtabs" ref={barRef}>
      <nav className="wtabs-list" aria-label={t("tabs.label")}>
        {state.tabs.map((tab, index) => {
          const shown = display(tab);
          const active = tab.id === state.activeId;
          const pinned = tab.id === HOME_TAB_ID;
          return (
            <div
              key={tab.id}
              className={`wtab${active ? " is-active" : ""}${pinned ? " is-pinned" : ""}${dragId === tab.id ? " is-dragging" : ""}`}
              data-tab={tab.id}
              data-kind={tab.kind}
              draggable={!pinned}
              onDragStart={pinned ? undefined : (event) => { setDragId(tab.id); event.dataTransfer.effectAllowed = "move"; }}
              onDragOver={(event) => { if (dragId) event.preventDefault(); }}
              onDrop={(event) => onDrop(event, index)}
              onDragEnd={() => setDragId(null)}
              onAuxClick={pinned ? undefined : (event) => { if (event.button === 1) { event.preventDefault(); close(tab.id); } }}
            >
              <Link className="wtab-main" href={tab.href} aria-current={active ? "page" : undefined} title={shown.meta ? `${shown.title} · ${shown.meta}` : shown.title}>
                <Icon name={shown.icon} size={15} />
                {/* The section an agent's tab is on shows in the tool's own
                    list and in the tooltip; on the tab it repeated it. */}
                <span className="wtab-label">{shown.title}</span>
              </Link>
              {pinned ? null : (
                <button className="wtab-close" type="button" aria-label={t("tabs.close", { title: shown.title })} onClick={() => close(tab.id)}>
                  <Icon name="i-x" size={13} />
                </button>
              )}
            </div>
          );
        })}
        {/* Every tab is one agent or page, so "+" opens a choice of what to
            open in a new tab. It used to link to Home, which is already the
            pinned first tab, so pressing it did nothing visible. */}
        <button
          ref={newBtnRef}
          className="wtabs-new"
          type="button"
          aria-haspopup="true"
          aria-expanded={newOpen}
          aria-label={t("tabs.new")}
          title={t("tabs.new")}
          onClick={toggleNew}
        >
          <Icon name="i-plus" size={15} />
        </button>
      </nav>

      {newOpen ? (
        <div ref={newPopRef} className="pop wtabs-newpop" role="menu" aria-label={t("tabs.new")} style={{ left: newLeft }}>
          <div className="ph">{t("tabs.newHeading")}</div>
          {newTabChoices(permissions).map((choice) => {
            const target = tabFor(choice.href);
            const open = target ? state.tabs.find((tab) => tab.id === target.id) : undefined;
            return (
              <Link
                key={choice.href}
                className="pi"
                role="menuitem"
                href={open?.href ?? choice.href}
                onClick={() => setNewOpen(false)}
              >
                <Icon name={choice.icon} size={15} />
                <span>
                  {word(choice.label)}
                  <small>{open ? t("tabs.alreadyOpen") : choice.agent ? t("tabs.meta.agent") : word(choice.group) || t("tabs.meta.page")}</small>
                </span>
              </Link>
            );
          })}
        </div>
      ) : null}

      <div className="wtabs-end" ref={listRef}>
        <button
          className="wtabs-icon"
          type="button"
          aria-haspopup="true"
          aria-expanded={listOpen}
          aria-label={t("tabs.search")}
          title={t("tabs.search")}
          onClick={() => { setListOpen((open) => !open); setQuery(""); setNewOpen(false); }}
        >
          <Icon name="i-chev" size={15} />
        </button>
        {listOpen ? (
          <div className="pop wtabs-pop" role="dialog" aria-label={t("tabs.search")}>
            <input
              className="input"
              type="search"
              autoFocus
              value={query}
              placeholder={t("tabs.searchPlaceholder")}
              aria-label={t("tabs.searchPlaceholder")}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="wtabs-pop-list">
              {matches.length === 0 ? <p className="wtabs-pop-empty">{t("tabs.none")}</p> : null}
              {matches.map((tab) => {
                const shown = display(tab);
                return (
                  <div key={tab.id} className={`pi${tab.id === state.activeId ? " is-active" : ""}`}>
                    <Link href={tab.href} onClick={() => setListOpen(false)}>
                      <Icon name={shown.icon} size={15} />
                      <span>{shown.title}<small>{shown.meta}</small></span>
                    </Link>
                    {tab.id === HOME_TAB_ID ? null : (
                      <button type="button" className="wtab-close" aria-label={t("tabs.close", { title: shown.title })} onClick={() => close(tab.id)}>
                        <Icon name="i-x" size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {state.tabs.length > 2 && state.activeId !== HOME_TAB_ID ? (
              <>
                <hr />
                <button className="pi" type="button" onClick={() => { setState((current) => closeOtherTabs(current, current.activeId)); setListOpen(false); }}>
                  {t("tabs.closeOthers")}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
