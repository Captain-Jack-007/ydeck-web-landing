import { DesktopView } from "@/components/workspace/DesktopView";

// The shell and auth guard live in layout.tsx; adding them here too nested one
// console inside another.
export default function DesktopPortalRoute() {
  return <DesktopView />;
}
