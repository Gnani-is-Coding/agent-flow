import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://localhost:3010";

// same-origin proxy: no CORS in dev, auth cookies stay first-party
const nextConfig: NextConfig = {
  // the e2e build goes to its own folder so it never clashes with a running dev server
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  reactStrictMode: true,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_URL}/api/v1/:path*` }];
  },
};

export default nextConfig;
