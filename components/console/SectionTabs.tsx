"use client";

import Link from "next/link";
import { useSettingsAt } from "@/components/console/settings-at";
import type { MessageKey } from "@/src/i18n/keys";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Tabs for a group of pages that are one thing to the user.
 *
 * Billing is one entry in the Settings sidebar with three pages (plan and
 * usage, change plan, invoices), shown as tabs so switching between them does
 * not look like leaving for somewhere else. The account's pages are entries of
 * their own in the Settings sidebar, so they need no tabs.
 */
export function SectionTabs({
  items,
  label,
}: {
  items: { href: string; label: string }[];
  label: string;
}) {
  const at = useSettingsAt();

  return (
    <nav className="ui-tabs" aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="ui-tab"
          aria-current={at === item.href ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export const BILLING_TABS: { href: string; label: MessageKey }[] = [
  { href: "/settings/billing", label: "billing.tab.plan" },
  { href: "/settings/plans", label: "billing.tab.change" },
  { href: "/settings/invoices", label: "billing.tab.invoices" },
];

/** Invoices are owner/admin only (`billing.manage`), so the tab is hidden from everyone else. */
export function BillingTabs() {
  const { hasPermission } = useWorkspace();
  const { t } = useI18n();
  const items = (hasPermission("billing.manage")
    ? BILLING_TABS
    : BILLING_TABS.filter((item) => item.href !== "/settings/invoices")
  ).map((item) => ({ href: item.href, label: t(item.label) }));
  return <SectionTabs items={items} label={t("nav.billing")} />;
}
