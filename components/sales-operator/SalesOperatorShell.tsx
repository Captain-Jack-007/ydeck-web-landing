"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";
import { Icon } from "@/components/console/IconSprite";
import { navLabelKey, toolSections } from "@/components/console/nav";
import { useFeatures } from "@/src/providers/features-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Sales Agent opened as one tool.
 *
 * The sidebar shows Sales Agent as a single entry. Its sections (workflow,
 * conversations, leads, channels, agent setup) are tabs here, inside the tool,
 * the way the Desktop app's Agent Hub opens it. Each tab keeps the flag and
 * permission it had in the sidebar, so nothing becomes reachable that was not.
 */
export function SalesOperatorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/sales-operator";
  const features = useFeatures();
  const { permissions } = useWorkspace();
  const { t } = useI18n();
  const sections = toolSections("Sales Agent", features, permissions);
  const word = (label: string) => {
    const key = navLabelKey(label);
    return key ? t(key) : label;
  };

  return (
    <AppShell>
      {sections.length > 1 ? (
        <nav className="so-tool-tabs" aria-label={t("salesWorkflow.sections")}>
          {sections.map((item) => {
            const active = item.match ? item.match(pathname) : pathname === item.href;
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                <Icon name={item.icon} size={15} />
                <span>{word(item.label)}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
      {children}
    </AppShell>
  );
}
