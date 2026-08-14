import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "VCG Platform — Agentic AI for Hiring",
  description:
    "Vitae (Agentic AI ATS), Emploi (Agentic AI job search), and Admin (approvals) — one unified platform by Vashistha Consulting Group.",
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
