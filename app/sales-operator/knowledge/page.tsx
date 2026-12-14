import { notFound } from "next/navigation";
import { AgentSetupView } from "@/components/sales-operator/AgentSetupView";
import { resolveFeatures } from "@/src/lib/features";

/** The middleware is the gate; this is a backstop. Dynamic so it runs per request. */
export const dynamic = "force-dynamic";

/** Sales Agent's Company knowledge: what it knows, and the steps to get it ready. */
export default function CompanyKnowledgePage() {
  if (!resolveFeatures().agentSetup) notFound();
  return <AgentSetupView part="knowledge" />;
}
