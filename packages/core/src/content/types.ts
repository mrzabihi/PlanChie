/**
 * Content administration — serialisable read models (category / banner /
 * featured plan). Articles and videos live in the magazine slice; these three
 * are the curated "surface content" the admin shapes the home + discover with.
 *
 * Every read model is a plain JSON shape — safe to pass across the
 * server→client boundary. Provenance: demo mode always labels items «نمونه».
 */

export interface ContentCategoryView {
  id: string;
  slug: string;
  title: string;
  blurb: string | null;
  /** One of the 7 fixed worlds (null for a standalone rail category). */
  world: string | null;
  kind: "world" | "rail";
  isActive: boolean;
  orderIndex: number;
}

export interface ContentBannerView {
  id: string;
  slotKey: string;
  title: string;
  lead: string;
  cta: string;
  href: string;
  desktop: string;
  mobile: string;
  alt: string;
  isActive: boolean;
  orderIndex: number;
}

export interface ContentFeaturedView {
  id: string;
  planId: string;
  reason: string | null;
  isActive: boolean;
  orderIndex: number;
}

export interface ContentSnapshot {
  mode: "demo" | "live";
  asOf: string;
  categories: ContentCategoryView[];
  banners: ContentBannerView[];
  featured: ContentFeaturedView[];
}
