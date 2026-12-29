import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent Next.js from inferring a parent directory containing an unrelated lockfile.
  outputFileTracingRoot: path.resolve(__dirname),
  webpack: (config, { isServer }) => {
    // Prevent client bundling from walking up to an unrelated parent C:\Users\...\node_modules\process.
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        process: false,
      };
    }
    return config;
  },
};

export default nextConfig;
