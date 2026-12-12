/**
 * In-memory Content store for LOCAL DEVELOPMENT when no database is available.
 *
 * Mirrors the magazine dev-store: ONLY active when `isDevNoDbMode()` is true
 * (non-production + AUTH_DEV_MODE=1). Production always uses the real DB
 * (tables `content_category`/`content_banner`/`content_featured`, migration
 * 0020). Lives on globalThis so it survives hot reloads. No PII, no money.
 */
import { isDevNoDbMode } from "../dev-mode";

/** A category is either one of the 7 fixed Worlds or a standalone rail category. */
export type ContentCategoryKind = "world" | "rail";

export interface DevContentCategory {
  id: string;
  slug: string;
  title: string;
  blurb: string | null;
  /** One of the 7 fixed worlds (null for a standalone rail category). */
  world: string | null;
  kind: ContentCategoryKind;
  isActive: boolean;
  orderIndex: number;
  createdAt: number;
  updatedAt: number;
}

export interface DevContentBanner {
  id: string;
  /** Stable, human-readable slot key — unique (e.g. "hero-nearby"). */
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
  createdAt: number;
  updatedAt: number;
}

export interface DevContentFeatured {
  id: string;
  /** Reference to a plan id (resolved to a DiscoveryPlan at read time). */
  planId: string;
  /** Editorial reason — explainable recommendation (non-negotiable #6). */
  reason: string | null;
  isActive: boolean;
  orderIndex: number;
  createdAt: number;
  updatedAt: number;
}

interface DevContentStore {
  categories: Map<string, DevContentCategory>;
  banners: Map<string, DevContentBanner>;
  featured: Map<string, DevContentFeatured>;
}

const g = globalThis as unknown as { __planchieDevContentStore?: DevContentStore };

function store(): DevContentStore {
  if (!g.__planchieDevContentStore) {
    g.__planchieDevContentStore = {
      categories: new Map(),
      banners: new Map(),
      featured: new Map(),
    };
  }
  return g.__planchieDevContentStore;
}

export function isDevContentMode(): boolean {
  return isDevNoDbMode();
}

/** Drop the in-memory store entirely (tests). Lazily re-materialized on next use. */
export function devResetContentStore(): void {
  g.__planchieDevContentStore = undefined;
}

export function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export const devContentStore = {
  get categories() {
    return store().categories;
  },
  get banners() {
    return store().banners;
  },
  get featured() {
    return store().featured;
  },
};
