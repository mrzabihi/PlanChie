/**
 * SR01 — home → search navigation target.
 *
 * Pure so the routing rule is unit-tested: an empty query opens the discover
 * browse surface, a non-empty query opens the filtered results page with the
 * query URL-encoded. The URL stays the single source of truth.
 */
export function homeSearchHref(rawQuery: string): string {
  const q = rawQuery.trim();
  if (!q) return "/discover";
  return `/discover?q=${encodeURIComponent(q)}`;
}
