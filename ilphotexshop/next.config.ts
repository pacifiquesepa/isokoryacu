import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.0.3", "192.168.199.246"],
  experimental: {
    agentFeedback: true,
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/admin", destination: "/super-admin/dashboard" },
        { source: "/admin/:path*", destination: "/super-admin/:path*" },
      ],
    };
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
