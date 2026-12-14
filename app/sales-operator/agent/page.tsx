import { notFound } from "next/navigation";
import { AgentSetupView } from "@/components/sales-operator/AgentSetupView";
import { resolveFeatures } from "@/src/lib/features";

/** The middleware is the gate; this is a backstop. Dynamic so it runs per request. */
export const dynamic = "force-dynamic";

/** Sales Agent's settings: how it talks, hands over and what it sends. */
export default function AgentSetupPage() {
  if (!resolveFeatures().agentSetup) notFound();
  return <AgentSetupView part="settings" />;
}
