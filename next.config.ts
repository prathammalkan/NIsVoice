import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pure zero-server static bundle (out/) for Capacitor Android/iOS & offline PWA
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
};

export default nextConfig;
