/**
 * Discovery slice — location+time discovery (PlanChie-Map-Simo.md).
 *
 * «الان این دور و بر چه خبره؟» — the read side of the map+time experience.
 * Pure functions here (readmodel) stay independent of any store; sources
 * (demo / pg) implement the same shape so the API surface never changes.
 */

export type DiscoveryWhen = "now" | "tonight" | "week" | "soon" | "weekend";

/** D02 — what kind of record a discovery row represents. */
export type DiscoveryKind = "event" | "plan" | "venue";

/** D02 — explicit sort mode (default stays the transparent legacy ranking). */
export type DiscoverySort = "soonest" | "distance" | "recommended";

/**
 * D02 — spatial scope. `bounds` is [west, south, east, north] (directive §۵).
 * `radius` and `bounds` are alternatives; `city` is the no-coordinate scope.
 */
export type DiscoveryScope =
  | { kind: "city" }
  | { kind: "bounds"; bbox: [number, number, number, number] }
  | { kind: "radius"; center: { lat: number; lng: number }; radiusM: number };

export interface DiscoveryFilters {
  /** Time lens: live now, rest of today, next 7 days, next 14 days, this weekend. */
  when?: DiscoveryWhen;
  /** Same-local-day lens: an ISO date string (takes precedence over `when`). */
  date?: string;
  /** SR05 — local hour (0-23) in the destination timezone. */
  hour?: number;
  /** SR05 — destination IANA timezone (default Asia/Tehran). */
  tz?: string;
  /**
   * SR05 — hard destination city when explicitly chosen (normalized region
   * name). The soft saved-city preference stays in `city`.
   */
  destination?: string;
  /** Bounding box centre (Tehran pilot). */
  lat?: number;
  lng?: number;
  /** Radius in kilometres (default 25). Ignored without lat/lng. */
  radiusKm?: number;
  /** One of the 7 worlds. */
  world?: string;
  /** Hard filter: delivery mode (onsite/online/hybrid). */
  deliveryMode?: "onsite" | "online" | "hybrid";
  /** Hard filter: price tier. `freeOnly` is the "free" shorthand. */
  price?: "free" | "paid";
  /** Hard constraint: only free plans. */
  freeOnly?: boolean;
  /** Free-text query (normalized + fuzzy-matched against title/summary/venue/world). */
  q?: string;
  /**
   * Soft preference — worlds the signed-in user likes (from their profile).
   * It biases the surprise/recommendation but is NEVER a hard filter (hard
   * constraints stay in `world`/`deliveryMode`/`price`/`when`).
   */
  interests?: string[];
  /**
   * Soft preference — the signed-in user's saved city (from their profile).
   * Plans whose venue city matches are ranked ahead of others; it NEVER
   * filters anything out and needs no coordinates (PR06).
   */
  city?: string;
  limit?: number;
  /** D02 — spatial scope (city / bounds / radius). Alternatives, never both. */
  scope?: DiscoveryScope;
  /** D02 — record kinds to include (event / plan / venue). Empty = all. */
  kinds?: DiscoveryKind[];
  /** D02 — category ids (world ids) to include. Empty = all. */
  categoryIds?: string[];
  /** D02 — half-open time window [from, to) as ISO instants. */
  from?: string;
  to?: string;
  /** D02 — explicit sort mode. */
  sort?: DiscoverySort;
  /** D02 — ranking origin, independent of the spatial scope. */
  origin?: { lat: number; lng: number };
  /** D02 — opaque cursor for the next page (filter-bound). */
  cursor?: string;
}

export interface DiscoveryVenue {
  venueName: string | null;
  addressBand: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  /**
   * D06 — ISO instant the exact address becomes visible; null/undefined means
   * the plan has no time-gated location. The exact address itself never
   * travels on the discovery read model — only this reveal instant does.
   */
  addressRevealAt?: string | null;
}

export interface DiscoveryPlan {
  id: string;
  title: string;
  summary: string | null;
  world: string | null;
  deliveryMode: "onsite" | "online" | "hybrid";
  priceModel: "free" | "paid";
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  endsAt: string | null;
  venue: DiscoveryVenue;
  /** True while startsAt <= now < endsAt (time-live, honest). */
  live: boolean;
  /** Demo/sample datum — the UI MUST show the «نمونه/توسعه» badge. */
  demo: boolean;
  /** Datum provenance (non-negotiable #5). */
  source: string;
  /** When this datum was last checked/refreshed (ISO). */
  checkedAt: string;
  /** 0..1 — demo data is always low confidence. */
  confidence: number;
  /**
   * The host's persisted artwork choice (serialisable), or null for auto.
   * RG02 — the plan's identity travels with the discovery read-model so the
   * same sticker the host picked shows up on every surface after re-login.
   */
  artChoice: { kind: string; id?: number | null; key?: string | null } | null;
  /**
   * Public URL of the chosen sticker, resolved by the web layer from the
   * sticker registry (never bundled into the client). Null when the plan has
   * no explicit sticker or the id is unknown — callers fall back to world art.
   */
  artSrc?: string | null;
  /** Kilometres from the query centre, when the caller sent lat/lng. */
  distanceKm?: number;
  /** D02 — record kind (event / plan / venue). Defaults to "plan". */
  kind?: DiscoveryKind;
  /** D07 — the matching session (occurrence) id, when the plan has sessions. */
  occurrenceId?: string | null;
  /** D07 — price unit label (e.g. «نفر»), when known. */
  priceUnit?: string | null;
  /** D07 — lifecycle status of the underlying record (published / cancelled / …). */
  status?: string;
  /** D07 — join policy (open / approval / invite_only). */
  joinPolicy?: string;
  /**
   * D03 — false when the price is not known yet. An unknown price is NEVER
   * treated as free (the `freeOnly` / `price:"free"` lenses exclude it).
   */
  priceKnown?: boolean;
}

export interface DiscoveryResult {
  mode: "demo" | "live";
  /** True when the live PG source is wired for this environment. */
  dataWired: boolean;
  asOf: string;
  counts: { now: number; tonight: number; week: number; soon: number; weekend?: number };
  items: DiscoveryPlan[];
  notice_fa: string | null;
  /** D02 — opaque cursor for the next page; null when this is the last page. */
  nextCursor?: string | null;
  /** D02 — insensitive key of the filter set this response belongs to. */
  queryKey?: string;
}