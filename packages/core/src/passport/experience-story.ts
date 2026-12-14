/**
 * Experience story card — pure data assembly (owner directive 2026-12-14).
 *
 * Builds the `ExperienceStoryData` a 9:16 share card renders, from REAL
 * experience facts only. Every field is optional and omitted when there is no
 * real source — the card never fabricates a city, date, route, companion, or
 * stamp. Privacy is applied here, server-side, before any pixel is drawn:
 *
 *   - locationVisibility "exact"  → exact place allowed (only with explicit
 *     permission; the caller passes it, this module never invents it);
 *   - "city"                      → place/venue name only, never the address;
 *   - "hidden"                    → no location and no route at all.
 *
 * The plan read model currently exposes no coordinates or route, so
 * `routePolyline`/`mapSnapshotUrl` are only ever set when a real source provides
 * them; otherwise the card falls back to the experience photo.
 */

export type LocationVisibility = "exact" | "city" | "hidden";

export interface StoryCompanion {
  displayName?: string;
  avatarUrl?: string;
  /** Only companions who consented to appear are included. */
  canAppearInStory: boolean;
}

export interface ExperienceStoryData {
  experienceId: string;
  title: string;
  city?: string;
  venueName?: string;
  dateLabel?: string;
  categoryLabel?: string;
  coverImageUrl?: string;
  mapSnapshotUrl?: string;
  routePolyline?: string;
  routeStartLabel?: string;
  routeEndLabel?: string;
  companions?: StoryCompanion[];
  passportStamp?: { label: string; imageUrl?: string };
  shareUrl: string;
  locationVisibility: LocationVisibility;
}

/** Raw facts the builder receives — already loaded, already authorized. */
export interface ExperienceStoryFacts {
  experienceId: string;
  title: string;
  /** The plan's world/category, if tagged. */
  world: string | null;
  /** ISO timestamp of the experience (end time preferred, else earned time). */
  occurredAt: string | null;
  /** Venue name from the plan location, if any. */
  venueName: string | null;
  /** City, if a real source provides it (the plan read model does not today). */
  city: string | null;
  /** The experience photo / sticker art URL, if any. */
  coverImageUrl: string | null;
  /** Real route polyline, only when a real source provides it. */
  routePolyline: string | null;
  /** Real map snapshot URL, only when a real source provides it. */
  mapSnapshotUrl: string | null;
  /** Companions with their consent flag. */
  companions: StoryCompanion[];
  /** The real passport stamp label (e.g. «تجربه ثبت شد»), if the stamp exists. */
  stampLabel: string | null;
  /** Public share URL, only when the experience may be public. */
  shareUrl: string | null;
  /** The owner's chosen location visibility. */
  locationVisibility: LocationVisibility;
}

function jalaliDateLabel(iso: string | null): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
}

/**
 * Assemble the card data from real facts, applying privacy and omission rules.
 * Returns null when there is no title (nothing honest to show).
 */
export function buildExperienceStory(facts: ExperienceStoryFacts): ExperienceStoryData | null {
  const title = facts.title.trim();
  if (!title) return null;

  const visibility = facts.locationVisibility;
  const showLocation = visibility !== "hidden";
  const showExact = visibility === "exact";

  // Location: never leak the exact address. "city" shows the venue/place name
  // only; "exact" may show the venue too (the exact address is never a card
  // field — it is not in this data shape at all).
  const venueName = showLocation ? (facts.venueName ?? undefined) : undefined;
  const city = showLocation ? (facts.city ?? undefined) : undefined;

  // Route/map only when a real source provided them AND location is not hidden.
  const routePolyline = showLocation ? (facts.routePolyline ?? undefined) : undefined;
  const mapSnapshotUrl = showLocation ? (facts.mapSnapshotUrl ?? undefined) : undefined;

  const companions = facts.companions
    .filter((c) => c.canAppearInStory)
    .map((c) => ({
      displayName: c.displayName,
      avatarUrl: c.avatarUrl,
      canAppearInStory: true,
    }));

  const data: ExperienceStoryData = {
    experienceId: facts.experienceId,
    title,
    shareUrl: facts.shareUrl ?? "",
    locationVisibility: visibility,
  };

  if (city) data.city = city;
  if (venueName) data.venueName = venueName;
  const dateLabel = jalaliDateLabel(facts.occurredAt);
  if (dateLabel) data.dateLabel = dateLabel;
  if (facts.world) data.categoryLabel = facts.world;
  if (facts.coverImageUrl) data.coverImageUrl = facts.coverImageUrl;
  if (mapSnapshotUrl) data.mapSnapshotUrl = mapSnapshotUrl;
  if (routePolyline) data.routePolyline = routePolyline;
  if (companions.length > 0) data.companions = companions;
  if (facts.stampLabel) data.passportStamp = { label: facts.stampLabel };

  // `showExact` is intentionally unused for a distinct field: the exact address
  // is never part of the card data shape, so "exact" only widens what the venue
  // label may show. Kept explicit so the intent is documented.
  void showExact;

  return data;
}

/** The location line to render: venue first, then city; undefined when hidden. */
export function locationLine(data: ExperienceStoryData): string | undefined {
  if (data.locationVisibility === "hidden") return undefined;
  const parts = [data.venueName, data.city].filter(Boolean);
  return parts.length > 0 ? parts.join("، ") : undefined;
}
