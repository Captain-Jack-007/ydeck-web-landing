import { Suspense } from "react";
import { PlannedScreen } from "@/components/console/PlannedScreen";
import { RequireAuth } from "@/src/providers/auth-provider";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequireAuth>
        <PlannedScreen
          title="Activity log"
          description="A record of what people and agents did in this workspace."
          needs="An activity log needs an audit endpoint, which the API does not expose yet."
        />
      </RequireAuth>
    </Suspense>
  );
}
