import { NextResponse, type NextRequest } from "next/server";
import { featureForPath, resolveFeatures } from "@/src/lib/features";

/**
 * Refuse a disabled feature's routes before anything renders.
 *
 * The page components also call notFound(), but that is a backstop, not the
 * gate: under static rendering notFound() is evaluated once at build time and
 * Next then serves the cached 404 *page* with a 200 status — the body says "not
 * found" while every machine reading the response sees success. Answering here
 * means the status and the body agree, and no page code runs at all.
 */
export function middleware(request: NextRequest) {
  const feature = featureForPath(request.nextUrl.pathname);
  if (!feature) return NextResponse.next();

  const flags = resolveFeatures();
  if (flags[feature]) return NextResponse.next();

  return new NextResponse(NOT_FOUND_BODY, {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Only the feature-gated paths; everything else skips the middleware. */
export const config = {
  matcher: [
    "/sales-operator/conversations/:path*",
    "/sales-operator/conversations",
    "/sales-operator/leads/:path*",
    "/sales-operator/leads",
    "/sales-operator/agent/:path*",
    "/sales-operator/agent",
    "/sales-operator/knowledge/:path*",
    "/sales-operator/knowledge",
    "/activity/:path*",
    "/activity",
  ],
};

// Plain and self-contained: the middleware runtime cannot render a React page,
// and a disabled route should look like a route that does not exist.
const NOT_FOUND_BODY = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page not found</title>
<style>
  body { margin:0; min-height:100vh; display:grid; place-items:center;
         font:400 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
         background:#f4f6fb; color:#0e1630; }
  main { text-align:center; padding:24px }
  h1 { margin:0 0 6px; font-size:19px }
  p { margin:0; color:#5a6382 }
  a { color:#1a33a6 }
</style></head>
<body><main>
  <h1>Page not found</h1>
  <p>This page isn't available. <a href="/workspace">Go to your workspace</a></p>
</main></body></html>`;
