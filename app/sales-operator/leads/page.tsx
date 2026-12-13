import { notFound } from "next/navigation";
import { LeadsView } from "@/components/sales-operator/LeadsView";
import { resolveFeatures } from "@/src/lib/features";

/** The middleware is the gate; this is a backstop. Dynamic so it runs per request. */
export const dynamic = "force-dynamic";

export default function LeadsPage() {
  if (!resolveFeatures().leads) notFound();
  return <LeadsView />;
}
