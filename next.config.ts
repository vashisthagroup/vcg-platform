import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the preview/proxy host to load dev resources. `**.e2b.app` covers
  // the sandbox preview domain; `**.localhost` is already allowed by default.
  allowedDevOrigins: ["**.e2b.app", "*.e2b.app"],

  // Produce a self-contained build for Docker/self-hosting (no node_modules
  // needed in the runtime image).
  output: "standalone",
};

export default nextConfig;
