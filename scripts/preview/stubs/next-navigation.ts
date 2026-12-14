/**
 * Stand-in for next/navigation in the static preview: the route lives in the
 * address's hash as a plain name ("/settings/access" is "#settings--access"),
 * which works inside sandboxed frames that refuse history.pushState and that
 * only pass plain #names through.
 */
import { useEffect, useState } from "react";

const HOME = "/workspace";

/** "/settings/access?x=1" to "settings--access"; the query is dropped. */
export function hashFor(href: string): string {
  return href.split(/[?#]/)[0].replace(/^\/+/, "").replace(/\//g, "--");
}

export function currentPath(): string {
  const name = typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, "");
  return name ? `/${name.replace(/--/g, "/")}` : HOME;
}

let current = typeof window === "undefined" ? HOME : currentPath();
const listeners = new Set<(path: string) => void>();
const announce = () => { current = currentPath(); listeners.forEach((listener) => listener(current)); };
if (typeof window !== "undefined") window.addEventListener("hashchange", announce);

export function navigate(href: string, replace = false) {
  const target = `#${hashFor(href)}`;
  try {
    if (replace) window.location.replace(target);
    else window.location.hash = target;
  } catch { /* a frame that refuses both still re-renders below */ }
  // Some frames do not fire hashchange for a script's own change.
  current = href.split(/[?#]/)[0] || HOME;
  listeners.forEach((listener) => listener(current));
}

export function usePathname(): string {
  const [path, setPath] = useState(current);
  useEffect(() => {
    listeners.add(setPath);
    return () => { listeners.delete(setPath); };
  }, []);
  return path;
}

export function useSearchParams() {
  return new URLSearchParams();
}

const router = {
  push: (href: string) => navigate(href),
  replace: (href: string) => navigate(href, true),
  back: () => window.history.back(),
  forward: () => window.history.forward(),
  refresh: () => {},
  prefetch: () => {},
};
export function useRouter() { return router; }
export function useParams() { return {}; }
export function redirect(href: string): never { navigate(href, true); throw new Error(`redirect ${href}`); }
export function notFound(): never { throw new Error("not found"); }
