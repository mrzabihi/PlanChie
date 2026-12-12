import type { NeshanEndpointSpec } from "./http";

/**
 * Administrative divisions (`/v2/region/*`). Requires an activation ticket, so
 * the live surface reports "not configured" until the owner activates it. The
 * response shape is defensive — no field names are asserted beyond id/name,
 * and both are optional until verified against a live key.
 */

export function provincesRequestSpec(): NeshanEndpointSpec {
  return { path: "/v2/region/provinces" };
}

export function citiesRequestSpec(provinceId: number | string): NeshanEndpointSpec {
  return { path: `/v2/region/provinces/${provinceId}/cities` };
}

export interface RegionEntry {
  id: number | string;
  name: string;
}

export function parseRegionList(raw: unknown): RegionEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: RegionEntry[] = [];
  for (const it of raw) {
    if (!it || typeof it !== "object") continue;
    const r = it as Record<string, unknown>;
    const id = r.id ?? r.code;
    const name = r.name ?? r.title;
    if ((typeof id === "number" || typeof id === "string") && typeof name === "string") {
      out.push({ id, name });
    }
  }
  return out;
}
