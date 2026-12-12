import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@planchie/core", "@planchie/db", "@planchie/shared"],
  images: {
    // Serve brand art as-is: the assets are already hand-optimized WebP/PNG
    // with transparency. Next's default AVIF/WebP re-encode would flatten
    // alpha channels (it converts to JPEG when no alpha is detected in the
    // pipeline) and break the floating-illustration art direction.
    unoptimized: true,
  },
  experimental: {
    // keep server actions explicit
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "geolocation=(self), camera=(self), microphone=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
