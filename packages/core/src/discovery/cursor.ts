/**
 * D02/D04 — filter-bound cursor and query key.
 *
 * Rules encoded here (directive §۵):
 *  - Stable sort and filter-dependent cursor: a cursor is only valid for the
 *    exact filter set that produced it.
 *  - On filter change the cursor is invalidated (and the previous request
 *    cancelled).
 *  - A stale or previous-user/previous-city response must not apply.
 */

import type { DiscoveryFilters } from "./types";

/**
 * D02 — a stable, case/space-insensitive key for the filter set. Two
 * requests with the same key are the same query; a different key means the
 * previous cursor and in-flight response are stale.
 */
export function discoveryQueryKey(filters: DiscoveryFilters): string {
  const norm = (s: string | undefined): string =>
    (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const parts: string[] = [
    `when=${norm(filters.when)}`,
    `date=${norm(filters.date)}`,
    `hour=${filters.hour ?? ""}`,
    `tz=${norm(filters.tz)}`,
    `dest=${norm(filters.destination)}`,
    `world=${norm(filters.world)}`,
    `delivery=${norm(filters.deliveryMode)}`,
    `price=${norm(filters.price)}`,
    `free=${filters.freeOnly === true ? "1" : ""}`,
    `q=${norm(filters.q)}`,
    `city=${norm(filters.city)}`,
    `sort=${norm(filters.sort)}`,
    `kinds=${(filters.kinds ?? []).slice().sort().join(",")}`,
    `cats=${(filters.categoryIds ?? []).slice().sort().join(",")}`,
    `from=${norm(filters.from)}`,
    `to=${norm(filters.to)}`,
    `lat=${filters.lat ?? ""}`,
    `lng=${filters.lng ?? ""}`,
    `r=${filters.radiusKm ?? ""}`,
    `scope=${filters.scope ? JSON.stringify(filters.scope) : ""}`,
    `origin=${filters.origin ? `${filters.origin.lat},${filters.origin.lng}` : ""}`,
  ];
  return parts.join("|");
}

/** D02 — encode a cursor: the offset plus the filter key it belongs to. */
export function encodeCursor(offset: number, queryKey: string): string {
  return Buffer.from(JSON.stringify({ o: offset, k: queryKey }), "utf8").toString("base64url");
}

/**
 * D02 — decode a cursor. Returns null when it is malformed or belongs to a
 * different filter set (the caller then starts from the first page).
 */
export function decodeCursor(cursor: string | undefined, queryKey: string): number | null {
  if (cursor === undefined || cursor === "") return null;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as { o?: unknown; k?: unknown };
    if (typeof parsed.o !== "number" || !Number.isInteger(parsed.o) || parsed.o < 0) return null;
    if (parsed.k !== queryKey) return null;
    return parsed.o;
  } catch {
    return null;
  }
}

/**
 * D04 — a response is stale when its query key no longer matches the current
 * filter set (the user changed a filter, city or user while it was in flight).
 */
export function isStaleResponse(responseKey: string, currentKey: string): boolean {
  return responseKey !== currentKey;
}
