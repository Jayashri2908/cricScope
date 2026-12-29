import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are statically prerendered; the only server code is the cached
  // `/api/live` proxy for the live-score feed.
  images: { unoptimized: true },
};

export default nextConfig;
