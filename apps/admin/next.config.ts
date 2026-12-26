import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Allow a production build beside a running dev server (Windows locks
  // .next/trace). Verification sets NEXT_DIST_DIR=.next-build.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@planchie/core", "@planchie/db", "@planchie/shared"],
  // P0-4: argon2 is a native addon; it must stay external so node-gyp-build
  // loads its prebuilt binary at runtime instead of webpack bundling it.
  serverExternalPackages: ["argon2"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Admin is a clickjacking target: deny framing everywhere.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
