import { notFound } from "next/navigation";
import { ConversationsView } from "@/components/sales-operator/ConversationsView";
import { resolveFeatures } from "@/src/lib/features";

/**
 * The middleware is the gate; this is a backstop in case the matcher and the
 * route list ever drift apart. Dynamic so the check runs per request: under
 * static rendering notFound() is evaluated once at build time and Next serves
 * the cached 404 page with a 200 status.
 */
export const dynamic = "force-dynamic";

export default function ConversationsPage() {
  // Off until the server deploy that serves these routes is live. A flagged-off
  // page is absent, not empty.
  if (!resolveFeatures().conversations) notFound();
  return <ConversationsView />;
}
