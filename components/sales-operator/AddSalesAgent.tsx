"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { contactEmail } from "@/components/ydeck/constants";
import { installSalesAgent } from "@/src/api/sales-operator";
import { YDeckApiError } from "@/src/api/client";
import { resolveAddSalesAgentRefusal, type AddSalesAgentRefusal } from "@/src/lib/agent-status";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Adds Sales Agent to the current workspace, then opens Channels, which is
 * the first setup step. Before this, "not added" sent people from the Sales
 * Agent page to Agents and back, and neither page could add it.
 */
function useAddSalesAgent() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const { refreshChannels } = useSalesOperatorChannels();
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<AddSalesAgentRefusal | null>(null);

  async function add() {
    if (!workspace?.id || busy) return;
    setBusy(true);
    setRefusal(null);
    try {
      await installSalesAgent(workspace.id);
      await refreshChannels();
      router.push("/sales-operator/channels");
    } catch (error) {
      const code = error instanceof YDeckApiError ? error.code : null;
      const status = error instanceof YDeckApiError ? error.status : undefined;
      setRefusal(resolveAddSalesAgentRefusal(code, status));
    } finally {
      setBusy(false);
    }
  }

  return { add, busy, refusal, disabled: !workspace?.id };
}

function RefusalNote({ refusal }: { refusal: AddSalesAgentRefusal }) {
  const { t } = useI18n();
  return (
    <p className="so-next__note" role="alert">
      {t(refusal.message)}{" "}
      {refusal.next === "plans" ? <Link className="link" href="/settings/plans">{t("addAgent.next.plans")}</Link> : null}
      {refusal.next === "contact" ? (
        <a className="link" href={`mailto:${contactEmail}?subject=${encodeURIComponent("Sales Agent access")}`}>{t("addAgent.next.contact")}</a>
      ) : null}
    </p>
  );
}

/** The button alone, for places that already explain the state (Home's greeting). */
export function AddSalesAgentButton({ primary = true }: { primary?: boolean }) {
  const { t } = useI18n();
  const { add, busy, refusal, disabled } = useAddSalesAgent();
  return (
    <>
      <button className={primary ? "btn primary" : "btn"} type="button" disabled={disabled || busy} onClick={() => void add()}>
        <Icon name="i-agent" /> {t(busy ? "addAgent.adding" : "addAgent.action")}
      </button>
      {refusal ? <RefusalNote refusal={refusal} /> : null}
    </>
  );
}

/** One row that says Sales Agent is not added and offers to add it. */
export function SalesAgentNotAddedRow() {
  const { t } = useI18n();
  const { add, busy, refusal, disabled } = useAddSalesAgent();
  return (
    <div className="card so-next" data-state="not-added">
      <span className="so-next__mark" aria-hidden><Icon name="i-agent" /></span>
      <div className="so-next__copy">
        <h2>{t("addAgent.title")}</h2>
        <p>{t("addAgent.text")}</p>
      </div>
      <button className="btn primary" type="button" disabled={disabled || busy} onClick={() => void add()}>
        {t(busy ? "addAgent.adding" : "addAgent.action")}
      </button>
      {refusal ? <RefusalNote refusal={refusal} /> : null}
    </div>
  );
}
