"use client";

import Link from "next/link";
import { Fragment, Suspense, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Icon } from "@/components/console/IconSprite";
import { isSettingsPath, navLabelKey, settingsSections } from "@/components/console/nav";
import { SettingsAtContext } from "@/components/console/settings-at";
import { settingsSectionFor } from "@/components/console/settings-sections";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { workspaceDisplayName, workspaceInitials } from "@/src/lib/workspace-name";

/**
 * Settings, as a window over the app, like a desktop app's settings window:
 * a search, who you are, the sections in groups on the left, and one section
 * on the right. Nothing else around it, and no tab of its own.
 *
 * `at` is the section shown. `onGo`, when given, switches sections inside the
 * window without leaving the page underneath (opened from the profile menu).
 * Without it the sections are ordinary links (the window was opened from a
 * Settings address). `children`, when given, is the section's content;
 * otherwise the section is loaded by its address.
 */
export function SettingsWindow({ at, onGo, onClose, children }: {
  at: string;
  onGo?: (href: string) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { workspace, permissions } = useWorkspace();
  const { summary } = useBilling();
  const [query, setQuery] = useState("");
  const windowRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);

  const word = (label: string | null | undefined) => {
    const key = navLabelKey(label);
    return key ? t(key) : label ?? "";
  };
  const email = user?.primaryEmail ?? "";
  const personName = user?.displayName?.trim() || email || t("shell.yourAccount");
  const wsName = workspaceDisplayName(workspace, user);
  const planName = summary?.subscription.planName ?? summary?.subscription.planKey ?? "Free";

  // Focus moves into the window when it opens, and back to where it was when it closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    windowRef.current?.focus();
    return () => { before?.focus?.(); };
  }, []);

  // A new section starts at its top.
  useEffect(() => { paneRef.current?.scrollTo({ top: 0 }); }, [at]);

  const needle = query.trim().toLocaleLowerCase(locale);
  const groups = settingsSections(permissions)
    .map((group) => ({
      ...group,
      items: needle
        ? group.items.filter((item) => (
          [word(item.label), group.label ? word(group.label) : ""].some((text) => text.toLocaleLowerCase(locale).includes(needle))
        ))
        : group.items,
    }))
    .filter((group) => group.items.length > 0);
  const isActive = (item: { href: string; match?: (pathname: string) => boolean }) => (item.match ? item.match(at) : at === item.href);

  // Inside the window, a link to another section switches sections; other
  // links leave as usual. A modified click still opens a new tab.
  const go = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onGo || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onGo(href);
  };
  const onPaneClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onGo || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const link = (event.target as HTMLElement).closest("a");
    const href = link?.getAttribute("href");
    if (!link || !href || link.target || !href.startsWith("/") || href.startsWith("//")) return;
    if (!isSettingsPath(href.split(/[?#]/)[0]) || !settingsSectionFor(href)) return;
    event.preventDefault();
    onGo(href.split(/[?#]/)[0]);
  };

  const Section = children === undefined ? settingsSectionFor(at) : null;

  return (
    <div className="setw-layer">
      <div className="setw-backdrop" role="presentation" onMouseDown={onClose} />
      <div
        ref={windowRef}
        className="setw"
        role="dialog"
        aria-modal="true"
        aria-label={t("nav.settings")}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          // A dialog a section opened closes first, on its own.
          if (windowRef.current?.querySelector(".modal-root")) return;
          event.stopPropagation();
          onClose();
        }}
      >
        <aside className="setw-side">
          <label className="set-search">
            <Icon name="i-search" size={16} />
            <input
              type="search"
              value={query}
              placeholder={t("settings.search")}
              aria-label={t("settings.search")}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && query) { event.preventDefault(); setQuery(""); }
              }}
            />
          </label>
          <Link className="set-me" href="/settings/profile" onClick={go("/settings/profile")} aria-current={at === "/settings/profile" ? "page" : undefined}>
            <span className="me-av">{workspaceInitials(personName)}</span>
            <span className="set-me__text">
              <b>{personName}</b>
              <small>{wsName} · {planName}</small>
            </span>
          </Link>
          <nav className="nav" aria-label={t("nav.settings")}>
            {groups.map((group, index) => (
              <Fragment key={group.label ?? index}>
                {group.label ? <h6>{word(group.label)}</h6> : null}
                {group.items.map((item) => (
                  <Link key={item.href} href={item.href} onClick={go(item.href)} aria-current={isActive(item) ? "page" : undefined}>
                    <Icon name={item.icon} />
                    <span>{word(item.label)}</span>
                  </Link>
                ))}
              </Fragment>
            ))}
            {groups.length === 0 ? <p className="set-none">{t("settings.searchEmpty")}</p> : null}
          </nav>
        </aside>

        <div ref={paneRef} className="setw-main" onClick={onPaneClick}>
          <button className="icon-btn setw-close" type="button" aria-label={t("settings.close")} title={t("settings.close")} onClick={onClose}>
            <Icon name="i-x" />
          </button>
          <SettingsAtContext.Provider value={at}>
            <Suspense fallback={<div className="setw-loading" aria-hidden />}>
              {children ?? (Section ? <Section /> : null)}
            </Suspense>
          </SettingsAtContext.Provider>
        </div>
      </div>
    </div>
  );
}
