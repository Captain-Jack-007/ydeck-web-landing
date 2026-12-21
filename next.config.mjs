const DEVELOPMENT_PHASE = "phase-development-server";
const LOCAL_API_ORIGIN = "http://localhost:2026";
const PRODUCTION_API_ORIGIN = "https://api.ydeck.app";

export function resolveApiProxyTarget(phase, configuredTarget = process.env.YDECK_API_PROXY_TARGET) {
  const target = configuredTarget || (phase === DEVELOPMENT_PHASE ? LOCAL_API_ORIGIN : PRODUCTION_API_ORIGIN);
  const parsedTarget = new URL(target);

  if (!['http:', 'https:'].includes(parsedTarget.protocol)) {
    throw new Error("YDECK_API_PROXY_TARGET must use HTTP or HTTPS.");
  }

  return parsedTarget.origin;
}

/** @type {(phase: string) => import('next').NextConfig} */
const createNextConfig = (phase) => ({
  // Bottom-left is where the console's sidebar footer shows Sales Agent status,
  // and the dev badge sat on top of it.
  devIndicators: {
    position: "bottom-right",
  },
  async redirects() {
    return [
      {
        source: "/enterprise/:path*",
        destination: "/",
        permanent: false,
      },
      // The old reporting-audit waitlist is retired; send visitors to the
      // landing page. The page code stays in place in case it returns.
      {
        source: "/waitlist",
        destination: "/",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    const apiProxyTarget = resolveApiProxyTarget(phase);
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiProxyTarget}/api/v1/:path*`,
      },
      {
        source: "/assets/report-templates/:path*",
        destination: `${apiProxyTarget}/assets/report-templates/:path*`,
      },
    ];
  },
});

export default createNextConfig;
