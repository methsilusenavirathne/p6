import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async rewrites() {
    return [
      {
        source: "/uploads/diagrams/:filename",
        destination: "/api/diagrams/:filename",
      },
    ];
  },
};

export default nextConfig;
