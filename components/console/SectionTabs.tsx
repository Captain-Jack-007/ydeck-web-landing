"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Tabs for a group of pages that are one thing to the user.
 *
 * "Your account" was three sidebar entries (Profile, Security, Account & data)
 * and "Billing" was three more (Billing, Plans, Invoices) — six nav items for
 * two subjects, each page arriving with no sense of where it sat. They are now
 * one nav entry each with tabs, so the sidebar lists subjects rather than
 * screens, and switching tab does not look like leaving for somewhere else.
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

export const ACCOUNT_TABS = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/security", label: "Security" },
  { href: "/settings/account", label: "Account & data" },
];

export const BILLING_TABS = [
  { href: "/settings/billing", label: "Plan and usage" },
  { href: "/settings/plans", label: "Change plan" },
  { href: "/settings/invoices", label: "Invoices" },
];

export function AccountTabs() {
  return <SectionTabs items={ACCOUNT_TABS} label="Your account" />;
}

/** Invoices are owner/admin only (`billing.manage`), so the tab is hidden from everyone else. */
export function BillingTabs() {
  const { hasPermission } = useWorkspace();
  const items = hasPermission("billing.manage")
    ? BILLING_TABS
    : BILLING_TABS.filter((item) => item.href !== "/settings/invoices");
  return <SectionTabs items={items} label="Billing" />;
}
