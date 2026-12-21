import type { MetadataRoute } from "next";

const siteUrl = "https://ydeck.app";

// Public marketing and legal pages are crawlable. Signed-in product areas and
// API routes are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/activity",
        "/agents",
        "/connect",
        "/design-gallery",
        "/desktop",
        "/desktop-portal",
        "/integrations",
        "/sales-operator",
        "/settings",
        "/voice-agent",
        "/workspace",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
