import { notFound } from "next/navigation";
import { ConversationsView } from "@/components/sales-operator/ConversationsView";
import { FEATURES } from "@/src/lib/features";

/**
 * Evaluated per request, not prerendered.
 *
 * With the default static rendering, notFound() runs once at build time and
 * Next then serves the cached 404 *page* with a 200 status — the body says
 * "not found" while every machine reading the response sees success.
 */
export const dynamic = "force-dynamic";

export default function ConversationsPage() {
  // Off until the server deploy that serves these routes is live. A flagged-off
  // page is absent, not empty.
  if (!FEATURES.conversations) notFound();
  return <ConversationsView />;
}
