import { Suspense } from "react";
import { PlannedScreen } from "@/components/console/PlannedScreen";
import { RequireAuth } from "@/src/providers/auth-provider";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequireAuth>
        <PlannedScreen
          title="Conversations"
          description="Customer conversations Sales Agent is handling, and the ones waiting for your team."
          needs="Conversations need a message history endpoint, which the API does not expose yet."
        />
      </RequireAuth>
    </Suspense>
  );
}
