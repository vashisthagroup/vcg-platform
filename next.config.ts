import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the preview/proxy host to load dev resources. `**.e2b.app` covers
  // the sandbox preview domain; `**.localhost` is already allowed by default.
  allowedDevOrigins: ["**.e2b.app", "*.e2b.app"],
  // Emploi (job-seeker site) and Vitae (ATS) are served as self-contained
  // static pages from /public. These rewrites give them clean entry URLs.
  async rewrites() {
    return [
      { source: "/emploi", destination: "/emploi/index.html" },
      { source: "/vitae", destination: "/vitae/index.html" },
      { source: "/employer", destination: "/employer/index.html" },
    ];
  },
};

export default nextConfig;
