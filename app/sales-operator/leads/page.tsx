import { Suspense } from "react";
import { PlannedScreen } from "@/components/console/PlannedScreen";
import { RequireAuth } from "@/src/providers/auth-provider";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RequireAuth>
        <PlannedScreen
          title="Leads"
          description="People Sales Agent has qualified from your connected channels."
          needs="Leads need a CRM endpoint, which the API does not expose yet."
        />
      </RequireAuth>
    </Suspense>
  );
}
