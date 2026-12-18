import { SalesWorkflowView } from "@/components/sales-operator/SalesWorkflowView";

/** Sales Agent opens on its workflow; the other sections are tabs in the same tool. */
export const dynamic = "force-dynamic";

export default function SalesOperatorPage() {
  return <SalesWorkflowView />;
}
