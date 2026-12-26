import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Allow a production build to run beside the dev server without fighting
  // over `.next` (Windows locks the dev server's trace file). CI and local
  // verification set NEXT_DIST_DIR=.next-build.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Expose the build id to the client so the service worker can key its cache
  // by deploy (see public/sw.js). Without this, a fixed cache name served
  // stale HTML/chunks and users saw old UI after a deploy.
  env: {
    NEXT_PUBLIC_BUILD_ID: process.env.NEXT_BUILD_ID ?? "dev",
  },
  transpilePackages: ["@planchie/core", "@planchie/db", "@planchie/shared"],
  // P0-4: argon2 is a native addon; it must stay external so node-gyp-build
  // loads its prebuilt binary at runtime instead of webpack bundling it.
  serverExternalPackages: ["argon2"],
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
