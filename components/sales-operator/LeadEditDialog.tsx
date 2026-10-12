"use client";

import { useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/account/ui";
import type { SalesLead } from "@/src/api/sales-operator/leads";
import type { MessageKey } from "@/src/i18n/keys";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * Edit the fields a person owns on a lead.
 *
 * One dialog rather than four inline editors: `value` is an amount and a
 * currency that must travel together, and an empty box has to mean "hand this
 * back to the agent" rather than "no change" — both are clearer stated once
 * than repeated per cell.
 */

export type LeadEdits = {
  interest: string | null;
  city: string | null;
  value: { amount: number; currency: string } | null;
  nextAction: string | null;
};

function sourceKey(setBy: SalesLead["interestSetBy"]): MessageKey | null {
  if (setBy === "agent") return "leadEdit.source.agent";
  if (setBy === "person") return "leadEdit.source.person";
  return null;
}

export function LeadEditDialog({
  lead,
  busy,
  onCancel,
  onSave,
}: {
  lead: SalesLead | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (edits: LeadEdits) => void;
}) {
  const { t } = useI18n();
  const describeSource = (setBy: SalesLead["interestSetBy"]) => { const key = sourceKey(setBy); return key ? t(key) : null; };
  const [interest, setInterest] = useState("");
  const [city, setCity] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    setInterest(lead?.interest ?? "");
    setCity(lead?.city ?? "");
    setAmount(lead?.value ? String(lead.value.amount) : "");
    setCurrency(lead?.value?.currency ?? "");
    setNextAction(lead?.nextAction ?? "");
    setError(null);
  }, [lead]);

  if (!lead) return null;

  const submit = () => {
    const trimmedAmount = amount.trim();
    const trimmedCurrency = currency.trim().toUpperCase();

    let value: LeadEdits["value"] = null;
    if (trimmedAmount || trimmedCurrency) {
      const parsed = Number(trimmedAmount.replaceAll(/[\s,]/g, ""));
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError("leadEdit.error.number");
        return;
      }
      // ISO 4217 is three letters; the server stores any of them, so the
      // console asks for one rather than assuming the workspace's currency.
      if (!/^[A-Z]{3}$/.test(trimmedCurrency)) {
        setError("leadEdit.error.currency");
        return;
      }
      value = { amount: parsed, currency: trimmedCurrency };
    }

    onSave({
      interest: interest.trim() || null,
      city: city.trim() || null,
      value,
      nextAction: nextAction.trim() || null,
    });
  };

  return (
    <ConfirmationDialog
      open
      title={t("leadEdit.title", { name: lead.customer?.displayName ?? t("leadEdit.lead") })}
      description={t("leadEdit.description")}
      confirmLabel={t("common.save")}
      confirmVariant="primary"
      loading={busy}
      onCancel={onCancel}
      onConfirm={submit}
    >
      <div className="form">
        {error ? <p className="muted" style={{ margin: 0, color: "var(--crit)", fontSize: 13 }}>{t(error)}</p> : null}

        <div className="field">
          <label htmlFor="lead-interest">{t("leadEdit.interest")}</label>
          <input className="input" id="lead-interest" value={interest} onChange={(e) => setInterest(e.target.value)} />
          {describeSource(lead.interestSetBy) ? <small>{describeSource(lead.interestSetBy)}</small> : null}
        </div>

        <div className="field">
          <label htmlFor="lead-city">{t("leadEdit.city")}</label>
          <input className="input" id="lead-city" value={city} onChange={(e) => setCity(e.target.value)} />
          {describeSource(lead.citySetBy) ? <small>{describeSource(lead.citySetBy)}</small> : null}
        </div>

        <div className="form-2">
          <div className="field">
            <label htmlFor="lead-amount">{t("leadEdit.value")}</label>
            <input className="input" id="lead-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="lead-currency">{t("leadEdit.currency")}</label>
            <input className="input" id="lead-currency" maxLength={3} placeholder="UZS" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
        </div>
        {describeSource(lead.valueSetBy) ? <small className="muted">{describeSource(lead.valueSetBy)}</small> : null}

        <div className="field">
          <label htmlFor="lead-next">{t("leadEdit.next")}</label>
          <input className="input" id="lead-next" value={nextAction} onChange={(e) => setNextAction(e.target.value)} />
          <small>
            {t(lead.nextActionSetBy === "agent" ? "leadEdit.next.agent" : "leadEdit.next.hint")}
          </small>
        </div>
      </div>
    </ConfirmationDialog>
  );
}
