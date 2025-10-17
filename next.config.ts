import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ✅ Ignore TypeScript errors during build
  typescript: {
    ignoreBuildErrors: true,
  },

  // ✅ Ignore ESLint errors during build
  eslint: {
    ignoreDuringBuilds: true,
  },

  // You can still add your custom config options below if needed
  // reactStrictMode: true,
};

export default nextConfig;
