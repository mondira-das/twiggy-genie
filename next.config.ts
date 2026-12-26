import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    outputFileTracingIncludes: {
  "/*": [
    "./data/twiggy.db",
    "./restaurants.json",
    "./dishes.json",
  ],
},
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["node:sqlite"],
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
