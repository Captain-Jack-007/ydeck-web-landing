"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const pathname = usePathname() ?? "";

  return (
    <nav className="ui-tabs" aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="ui-tab"
          aria-current={pathname === item.href ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export const BILLING_TABS = [
  { href: "/settings/billing", label: "Plan and usage" },
  { href: "/settings/plans", label: "Change plan" },
  { href: "/settings/invoices", label: "Invoices" },
];

/** Invoices are owner/admin only (`billing.manage`), so the tab is hidden from everyone else. */
export function BillingTabs() {
  const { hasPermission } = useWorkspace();
  const items = hasPermission("billing.manage")
    ? BILLING_TABS
    : BILLING_TABS.filter((item) => item.href !== "/settings/invoices");
  return <SectionTabs items={items} label="Billing" />;
}
