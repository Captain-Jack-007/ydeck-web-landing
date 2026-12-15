"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, Panel, SettingsHeader, SkeletonBlock, StatusBadge, WorkspaceRequiredState } from "@/components/account/ui";
import { BillingTabs } from "@/components/console/SectionTabs";
import type { PublicInvoice } from "@/src/api/types";
import type { MessageKey, Translate } from "@/src/i18n/translate";
import { isAllowedBillingUrl } from "@/src/lib/billing-url";
import { formatCurrencyMinor, formatDateTime } from "@/src/lib/format";
import { useBilling } from "@/src/providers/billing-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

const INVOICE_STATUS_LABELS: Record<string, MessageKey> = {
  draft: "invoices.status.draft",
  open: "invoices.status.open",
  paid: "invoices.status.paid",
  uncollectible: "invoices.status.uncollectible",
  void: "invoices.status.void",
};

/** Statuses with no key yet keep the old formatting: words split and capitalised. */
function invoiceStatusLabel(status: string, t: Translate) {
  const key = INVOICE_STATUS_LABELS[status];
  return key ? t(key) : status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** What was paid once anything was paid; otherwise what is owed. */
function invoiceAmount(invoice: PublicInvoice) {
  if (invoice.amountPaid != null && invoice.amountPaid > 0) return invoice.amountPaid;
  return invoice.amountDue ?? invoice.amountPaid ?? null;
}

export default function InvoicesPage() {
  const { workspace, hasPermission } = useWorkspace();
  const { t, locale } = useI18n();
  // The invoices route requires billing.manage; asking without it only returns a 403.
  const canViewInvoices = hasPermission("billing.manage");
  const { invoices, refreshInvoices, invoiceStatus, invoiceError, summary } = useBilling();
  const [page, setPage] = useState(1);
  const [pagingAction, setPagingAction] = useState<"previous" | "next" | null>(null);

  useEffect(() => {
    let active = true;
    if (workspace?.id && canViewInvoices) {
      void refreshInvoices(page).finally(() => {
        if (active) {
          setPagingAction(null);
        }
      });
    } else {
      setPagingAction(null);
    }
    return () => {
      active = false;
    };
  }, [canViewInvoices, page, refreshInvoices, workspace?.id]);

  return (
    <>
      <SettingsHeader
        title={t("nav.billing")}
        description={t("billing.description")}
      />
      <BillingTabs />
      {!workspace ? (
        <WorkspaceRequiredState
          title={t("invoices.noWorkspace.title")}
          description={t("invoices.noWorkspace.text")}
        />
      ) : !canViewInvoices ? (
        <EmptyState title={t("invoices.noAccess.title")}>
          {t("invoices.noAccess.text", { workspace: workspace.name })}
        </EmptyState>
      ) : (
      <Panel title={t("invoices.title")} description={t("invoices.description", { workspace: workspace.name })}>
        {invoiceStatus === "loading" || invoiceStatus === "idle" ? (
          <SkeletonBlock rows={4} />
        ) : invoiceStatus === "error" ? (
          <EmptyState
            title={t("invoices.error.title")}
            action={<Button type="button" variant="secondary" onClick={() => void refreshInvoices(page)}>{t("common.tryAgain")}</Button>}
          >
            {invoiceError ?? t("invoices.error.text")}
          </EmptyState>
        ) : invoices?.items?.length ? (
          <div className="account-table invoice-table" role="table" aria-label={t("invoices.table.label")}>
            <div className="invoice-table__header" role="row">
              <span role="columnheader">{t("invoices.col.invoice")}</span>
              <span role="columnheader">{t("invoices.col.date")}</span>
              <span role="columnheader">{t("invoices.col.amount")}</span>
              <span role="columnheader">{t("invoices.col.status")}</span>
              <span role="columnheader">{t("invoices.col.receipt")}</span>
            </div>
            {invoices.items.map((invoice) => (
              <div className="account-table-row invoice-table__row" role="row" key={invoice.id}>
                <strong role="cell" data-label={t("invoices.col.invoice")}>{invoice.number ?? t("invoices.unnumbered")}</strong>
                <span role="cell" data-label={t("invoices.col.date")}>
                  {formatDateTime(invoice.createdAt ?? null, locale)}
                  {invoice.periodStart || invoice.periodEnd ? <small>{formatDateTime(invoice.periodStart ?? null, locale)} – {formatDateTime(invoice.periodEnd ?? null, locale)}</small> : null}
                </span>
                <span role="cell" data-label={t("invoices.col.amount")}>
                  {invoiceAmount(invoice) != null && invoice.currency
                    ? formatCurrencyMinor(invoiceAmount(invoice) ?? 0, invoice.currency)
                    : "—"}
                </span>
                <span role="cell" data-label={t("invoices.col.status")}><StatusBadge tone={invoice.status ?? "neutral"}>{invoice.status ? invoiceStatusLabel(invoice.status, t) : t("common.unavailable")}</StatusBadge></span>
                <span role="cell" data-label={t("invoices.col.receipt")}>
                  {invoice.hostedInvoiceUrl && isAllowedBillingUrl(invoice.hostedInvoiceUrl) ? (
                    <a className="account-link account-link--compact" href={invoice.hostedInvoiceUrl} rel="noreferrer noopener" target="_blank">
                      {t("invoices.receipt.open")}
                    </a>
                  ) : <span className="account-meta">{t("common.unavailable")}</span>}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title={t("invoices.empty.title")}>
            {summary?.subscription.planKey === "free"
              ? t("invoices.empty.free")
              : t("invoices.empty.paid")}
          </EmptyState>
        )}
        {invoices?.items?.length && (page > 1 || invoices.hasNextPage) ? (
        <div className="account-actions account-actions--section">
          <Button
            variant="secondary"
            type="button"
            loading={pagingAction === "previous"}
            disabled={page === 1 || invoiceStatus === "loading" || pagingAction !== null}
            onClick={() => {
              setPagingAction("previous");
              setPage((current) => Math.max(1, current - 1));
            }}
          >
            {t("invoices.page.previous")}
          </Button>
          <Button
            variant="secondary"
            type="button"
            loading={pagingAction === "next"}
            disabled={invoiceStatus === "loading" || pagingAction !== null || invoices?.hasNextPage === false}
            onClick={() => {
              setPagingAction("next");
              setPage((current) => current + 1);
            }}
          >
            {t("invoices.page.next")}
          </Button>
        </div>
        ) : null}
      </Panel>
      )}
    </>
  );
}
