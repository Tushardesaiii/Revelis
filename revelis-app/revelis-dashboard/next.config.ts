import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json at D:\Revelis (an outer dev-orchestration
  // folder, not a real workspace) makes Turbopack misdetect the monorepo
  // root, which breaks React Server Component module resolution. Pin it
  // explicitly to this project.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
