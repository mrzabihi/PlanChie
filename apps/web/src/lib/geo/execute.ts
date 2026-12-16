import {
  createGeoRegistry,
  createNeshanAdapter,
  getGeoCache,
  getGeoGovernance,
  readNeshanConfig,
  type GeoRegistry,
  type NeshanTransport,
} from "@planchie/core/geo";
import { neshanFetch } from "@/lib/neshan/fetch";

/**
 * Server-side wiring for the provider-agnostic location intelligence layer.
 *
 * One execution path: registry → governance (budget/circuit) → cache →
 * Neshan adapter → `neshanFetch` transport (which injects the server-only
 * service key and maps upstream errors). The registry is rebuilt per call so
 * admin toggles / env changes take effect immediately; the cache and
 * governance singletons live on `globalThis` (dev-no-DB).
 */

const transport: NeshanTransport = (service, spec, timeoutMs) =>
  neshanFetch(service, spec, timeoutMs);

export function getGeoRegistry(): GeoRegistry {
  const adapter = createNeshanAdapter({
    transport,
    readConfig: () => readNeshanConfig(),
  });
  return createGeoRegistry({
    providers: [adapter],
    cache: getGeoCache(),
    governance: getGeoGovernance(),
  });
}

/** Public readiness snapshot (no secrets) for `/api/geo/status`. */
export function geoStatusSnapshot() {
  const config = readNeshanConfig();
  const registry = getGeoRegistry();
  return {
    ok: true as const,
    configured: config.configured,
    providers: registry.providers().map((p) => ({
      id: p.id,
      displayName: p.displayName,
      configured: p.configured,
      services: p.services,
      enabled: p.enabled,
    })),
    map: { keyPresent: config.mapKey !== null },
    services: config.services,
  };
}
