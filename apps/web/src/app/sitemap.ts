import type { MetadataRoute } from "next";
import { PUBLIC_ORIGINS } from "@/lib/config/domains";

/**
 * Sitemap for the LANDING surface only.
 *
 * Privacy rule (non-negotiable #7): private plans and app-internal routes are
 * never listed here. Only public marketing pages are indexed. The app surface
 * (`app.planchie.com`) is intentionally not in the sitemap.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = PUBLIC_ORIGINS.landing;
  const now = new Date();

  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/#worlds`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/#how`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/#faq`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];
}
