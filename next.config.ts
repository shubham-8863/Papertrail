import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent Next.js from inferring a parent directory containing an unrelated lockfile.
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
