import type { NextConfig } from "next";

// BASE_PATH is fixed at build time.
const basePath = (process.env.BASE_PATH || "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: basePath || undefined,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  poweredByHeader: false,
  // Server-only packages. better-sqlite3 is a native module.
  serverExternalPackages: ["better-sqlite3", "web-push", "node-cron"],
};

export default nextConfig;
