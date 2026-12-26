import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

const SITE_TITLE = "Vashistha Consulting Group — Jobs and hiring that shows its work";
const SITE_DESC =
  "Search open roles on Emploi, run your hiring in Vitae, or post a job for free. Every applicant gets a fit score that lists the skills found and the skills missing.";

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
