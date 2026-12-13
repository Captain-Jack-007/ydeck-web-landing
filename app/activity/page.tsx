import { notFound } from "next/navigation";
import { ActivityView } from "@/components/console/ActivityView";
import { resolveFeatures } from "@/src/lib/features";

/** The middleware is the gate; this is a backstop. Dynamic so it runs per request. */
export const dynamic = "force-dynamic";

export default function ActivityPage() {
  if (!resolveFeatures().activity) notFound();
  return <ActivityView />;
}
