import { Suspense } from "react";
import { TableSkeleton } from "@/components/console/Skeleton";
import { VoiceCalls } from "@/components/voice-agent/VoiceCalls";

export default function Page() {
  return <Suspense fallback={<TableSkeleton rows={6} cols={5} />}><VoiceCalls /></Suspense>;
}
