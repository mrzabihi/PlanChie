import { neshanError, type NeshanErrorShape } from "./errors";

/**
 * Server-side Neshan configuration. Reads env only — never user input.
 *
 *   NESHAN_SERVICE_API_KEY            service key (server-only, for the proxy)
 *   NEXT_PUBLIC_NESHAN_MAP_API_KEY    web-map key (client SDK; domain-restricted)
 *   NESHAN_BASE_URL                   override (default https://api.neshan.org)
 *   NESHAN_TIMEOUT_MS                 upstream timeout (default 6000)
 *   NESHAN_SEARCH_ENABLED=0|1         per-service kill-switches (default on)
 *   NESHAN_GEOCODING_ENABLED          …
 *   NESHAN_ROUTING_ENABLED            …
 *   NESHAN_REGION_ENABLED             …
 *
 * Admin toggles layer on top via a `globalThis.__planchieNeshan` dev-store
 * override (same convention as maintenance mode). It survives a browser
 * refresh (lives in the server process) but not a server restart; production
 * persistence maps to a settings table (deferred to production excellence).
 */

export type NeshanService = "search" | "geocoding" | "routing" | "region";

export interface NeshanConfig {
  baseUrl: string;
  serviceKey: string | null;
  mapKey: string | null;
  /** True when the service key is present — gate for every proxy call. */
  configured: boolean;
  timeoutMs: number;
  services: Record<NeshanService, boolean>;
}

export const NESHAN_BASE_URL = "https://api.neshan.org";
export const DEFAULT_TIMEOUT_MS = 6_000;

const TRUEISH = new Set(["1", "on", "true", "yes"]);
const FALSEISH = new Set(["0", "off", "false", "no"]);

interface NeshanOverride {
  services?: Partial<Record<NeshanService, boolean>>;
}

function readToggle(
  env: Record<string, string | undefined>,
  name: string,
  fallback: boolean,
  override: boolean | undefined,
): boolean {
  if (override !== undefined) return override;
  const raw = env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (TRUEISH.has(raw)) return true;
  if (FALSEISH.has(raw)) return false;
  return fallback;
}

export function readNeshanConfig(
  env: Record<string, string | undefined> = process.env,
): NeshanConfig {
  const override = (globalThis as { __planchieNeshan?: NeshanOverride })
    .__planchieNeshan?.services;
  const serviceKey = env.NESHAN_SERVICE_API_KEY?.trim() || null;
  const mapKey = env.NEXT_PUBLIC_NESHAN_MAP_API_KEY?.trim() || null;
  const timeoutRaw = Number(env.NESHAN_TIMEOUT_MS);
  return {
    baseUrl: env.NESHAN_BASE_URL?.trim() || NESHAN_BASE_URL,
    serviceKey,
    mapKey,
    configured: serviceKey !== null,
    timeoutMs: Number.isFinite(timeoutRaw) && timeoutRaw > 0 ? timeoutRaw : DEFAULT_TIMEOUT_MS,
    services: {
      search: readToggle(env, "NESHAN_SEARCH_ENABLED", true, override?.search),
      geocoding: readToggle(env, "NESHAN_GEOCODING_ENABLED", true, override?.geocoding),
      routing: readToggle(env, "NESHAN_ROUTING_ENABLED", true, override?.routing),
      region: readToggle(env, "NESHAN_REGION_ENABLED", true, override?.region),
    },
  };
}

/** Dev-store toggle setter used by the admin API (dev persistence). */
export function setNeshanServiceOverride(service: NeshanService, enabled: boolean): void {
  const g = globalThis as { __planchieNeshan?: NeshanOverride };
  g.__planchieNeshan = g.__planchieNeshan ?? {};
  g.__planchieNeshan.services = g.__planchieNeshan.services ?? {};
  g.__planchieNeshan.services[service] = enabled;
}

/**
 * Evaluate readiness for a service. Returns the error shape to send back to
 * the client, or `null` when the call should proceed. Fails closed: no key or
 * a disabled service always yields an honest 503, never a fake success.
 */
export function neshanGate(
  config: NeshanConfig,
  service: NeshanService,
): NeshanErrorShape | null {
  if (!config.configured) return neshanError("NOT_CONFIGURED", 503);
  if (!config.services[service]) return neshanError("SERVICE_DISABLED", 503);
  return null;
}
