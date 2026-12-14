import type { NextConfig } from "next";

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://forge-backend-1-thl9.onrender.com"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: "/api/procurement/:path*",
        destination: `${BACKEND_URL}/api/procurement/:path*/`,
      },
    ];
  },
};

export default nextConfig;
