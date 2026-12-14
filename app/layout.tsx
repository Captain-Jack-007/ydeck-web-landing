import type { Metadata } from "next";
import { ScrollToTopOnLoad } from "@/components/ScrollToTopOnLoad";
import { VisitBeacon } from "@/components/VisitBeacon";
import { AppProviders } from "@/src/providers/app-providers";
import { FeatureProvider } from "@/src/providers/features-provider";
import { resolveFeatures } from "@/src/lib/features";
import "./fonts.css";
import "./globals.css";
import "./account.css";
import "./workspace.css";
import "./desktop-portal.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ydeck.app"),
  title: "YDeck — AI Agent Workspace for Companies",
  description:
    "Deploy AI agents, connect customer channels, and keep your team in control. Start with YDeck Sales Agent and Sales Operator.",
  openGraph: {
    title: "YDeck — AI Agent Workspace for Companies",
    description:
      "Your company’s workspace for AI agents—starting with sales.",
    images: [
      {
        url: "/ydeck.png",
        width: 360,
        height: 360,
        alt: "YDeck AI Agent Workspace logo",
      },
    ],
  },
  icons: {
    // Pixel-snapped sizes from the brand kit: the full 25-tile grid is not
    // legible below 48px, so the small sizes use the prepared variants rather
    // than a downscaled master.
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/brand/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/brand/favicon-48.png", type: "image/png", sizes: "48x48" },
    ],
    apple: [{ url: "/brand/ydeck-app-icon-180.png", type: "image/png", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body suppressHydrationWarning>
        {/* Resolved here, on the server: the flag names are server-only, so
            reading them in the browser would always yield "off". */}
        <FeatureProvider value={resolveFeatures()}>
          <AppProviders>
            <ScrollToTopOnLoad />
            <VisitBeacon />
            {children}
          </AppProviders>
        </FeatureProvider>
      </body>
    </html>
  );
}
