import { Suspense } from "react";
import { PlannedScreen } from "@/components/console/PlannedScreen";
import { RequireAuth } from "@/src/providers/auth-provider";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequireAuth>
        <PlannedScreen
          title="Agent setup"
          description="What Sales Agent is allowed to say, and when it should hand over to your team."
          needs="Agent configuration needs a policy endpoint, which the API does not expose yet."
        />
      </RequireAuth>
    </Suspense>
  );
}
