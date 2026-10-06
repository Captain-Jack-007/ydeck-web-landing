"use client";

import { useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/account/ui";
import type { SalesLead } from "@/src/api/sales-operator/leads";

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

function describeSource(setBy: SalesLead["interestSetBy"]): string | null {
  if (setBy === "agent") return "Read from the chat by Sales Agent. Clear the box to let it fill this again.";
  if (setBy === "person") return "Entered by someone on your team.";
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
  const [interest, setInterest] = useState("");
  const [city, setCity] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [error, setError] = useState<string | null>(null);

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
        setError("Enter the value as a number, or leave both boxes empty.");
        return;
      }
      // ISO 4217 is three letters; the server stores any of them, so the
      // console asks for one rather than assuming the workspace's currency.
      if (!/^[A-Z]{3}$/.test(trimmedCurrency)) {
        setError("Enter a three-letter currency code, for example UZS or USD.");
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
      title={`Edit ${lead.customer?.displayName ?? "lead"}`}
      description="An empty box clears the field and lets Sales Agent fill it again from the conversation."
      confirmLabel="Save"
      confirmVariant="primary"
      loading={busy}
      onCancel={onCancel}
      onConfirm={submit}
    >
      <div className="form">
        {error ? <p className="muted" style={{ margin: 0, color: "var(--crit)", fontSize: 13 }}>{error}</p> : null}

        <div className="field">
          <label htmlFor="lead-interest">Interest</label>
          <input className="input" id="lead-interest" value={interest} onChange={(e) => setInterest(e.target.value)} />
          {describeSource(lead.interestSetBy) ? <small>{describeSource(lead.interestSetBy)}</small> : null}
        </div>

        <div className="field">
          <label htmlFor="lead-city">City</label>
          <input className="input" id="lead-city" value={city} onChange={(e) => setCity(e.target.value)} />
          {describeSource(lead.citySetBy) ? <small>{describeSource(lead.citySetBy)}</small> : null}
        </div>

        <div className="form-2">
          <div className="field">
            <label htmlFor="lead-amount">Value</label>
            <input className="input" id="lead-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="lead-currency">Currency</label>
            <input className="input" id="lead-currency" maxLength={3} placeholder="UZS" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
        </div>
        {describeSource(lead.valueSetBy) ? <small className="muted">{describeSource(lead.valueSetBy)}</small> : null}

        <div className="field">
          <label htmlFor="lead-next">Next action</label>
          <input className="input" id="lead-next" value={nextAction} onChange={(e) => setNextAction(e.target.value)} />
          <small>
            {lead.nextActionSetBy === "agent"
              ? "Sales Agent wrote this because the conversation needs a person. Your line replaces it."
              : "One short line for whoever picks this up."}
          </small>
        </div>
      </div>
    </ConfirmationDialog>
  );
}
