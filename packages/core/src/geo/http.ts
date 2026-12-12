import type { NeshanService } from "./config";

/**
 * Request builder for Neshan HTTP calls. Pure (no `fetch`, no `URL`) so the
 * geo module stays import-safe and unit-testable. The actual network call
 * lives in the web proxy (`apps/web/src/lib/neshan/*`) where the service key
 * is injected from env and never leaves the server.
 */

export interface NeshanRequest {
  url: string;
  headers: Record<string, string>;
}

export type NeshanParam = string | number | boolean | undefined;

/** Path + query params that describe one upstream endpoint. */
export interface NeshanEndpointSpec {
  path: string;
  params?: Record<string, NeshanParam>;
}

/** Serialize one query param, encoding `|` (waypoints) and `,` correctly. */
export function buildQueryString(params?: Record<string, NeshanParam>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.join("&");
}

/**
 * Build the full request (URL + `Api-Key` header) for an endpoint spec.
 * `apiKey` is a required argument — never defaulted from env here — so callers
 * (the proxy) are explicit about the key they hold.
 */
export function buildNeshanRequest(
  baseUrl: string,
  spec: NeshanEndpointSpec,
  apiKey: string,
): NeshanRequest {
  const qs = buildQueryString(spec.params);
  return {
    url: `${baseUrl}${spec.path}${qs ? `?${qs}` : ""}`,
    headers: { "Api-Key": apiKey, Accept: "application/json" },
  };
}

/** Service name for telemetry/labelling — never carries the key. */
export type { NeshanService };
