import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

const SITE_TITLE = "Vashistha Consulting Group — Careers & Agentic AI Hiring";
const SITE_DESC =
  "Explore open roles and apply at Vashistha Consulting Group (VCG). Emploi (agent-ranked job search), Vitae (AI ATS) and employer job posting — one unified hiring platform.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.vashisthagroup.net"),
  title: SITE_TITLE,
  description: SITE_DESC,
  openGraph: {
    type: "website",
    url: "https://www.vashisthagroup.net/",
    siteName: "Vashistha Consulting Group",
    title: SITE_TITLE,
    description: SITE_DESC,
    images: [{ url: "/logo.png", width: 1200, height: 630, alt: "Vashistha Consulting Group" }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESC,
    images: ["/logo.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col app-bg">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
