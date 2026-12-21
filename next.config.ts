import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ['@point-of-sale/receipt-printer-encoder'],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
