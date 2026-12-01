import type { MetadataRoute } from "next";
import { PUBLIC_ORIGINS } from "@/lib/config/domains";

/**
 * robots.txt.
 *
 * The landing is crawlable. App-internal and auth routes are disallowed so
 * private/authenticated surfaces never get indexed. Private plans are also
 * excluded at the data layer (they are not rendered on public links at all).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/auth", "/api/", "/home", "/profile", "/plans/new", "/offline"],
      },
    ],
    sitemap: `${PUBLIC_ORIGINS.landing}/sitemap.xml`,
    host: PUBLIC_ORIGINS.landing,
  };
}
