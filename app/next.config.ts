import type { NextConfig } from "next";

// BASE_PATH is fixed at build time.
const basePath = (process.env.BASE_PATH || "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: basePath || undefined,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  poweredByHeader: false,
  // mysql2 and web-push are server-only and use Node built-ins.
  serverExternalPackages: ["mysql2", "web-push", "node-cron"],
};

export default nextConfig;
