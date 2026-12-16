import { describe, expect, it } from "vitest";
import { createGeoCache } from "./cache";
import { createGovernance } from "./governance";
import { createNeshanAdapter, type NeshanTransport } from "./neshan-adapter";
import { createGeoRegistry, geoHttpStatus } from "./registry";
import { GeoTransportError, type LocationProvider } from "./providers";
import type { NeshanConfig } from "./config";

const CONFIGURED: NeshanConfig = {
  baseUrl: "https://api.neshan.org",
  serviceKey: "test-key",
  mapKey: "map-key",
  configured: true,
  timeoutMs: 6000,
  services: { search: true, geocoding: true, routing: true, region: true },
};

const UNCONFIGURED: NeshanConfig = {
  ...CONFIGURED,
  serviceKey: null,
  mapKey: null,
  configured: false,
};

function fakeTransport(
  handler: (service: string, path: string) => unknown,
): NeshanTransport {
  return async (service, spec) => handler(service, spec.path);
}

describe("geo cache", () => {
  it("returns a value within TTL and misses after it", () => {
    const cache = createGeoCache();
    cache.set("k", { a: 1 }, 1000, 0);
    expect(cache.get("k", 1000, 500)).toEqual({ a: 1 });
    expect(cache.get("k", 1000, 1000)).toBeUndefined();
  });

  it("prunes entries older than 4×TTL on write", () => {
    const cache = createGeoCache();
    cache.set("old", 1, 100, 0);
    cache.set("new", 2, 100, 500);
    expect(cache.stats(500).size).toBe(1);
  });

  it("clear returns the number of removed entries", () => {
    const cache = createGeoCache();
    cache.set("a", 1, 1000, 0);
    cache.set("b", 2, 1000, 0);
    expect(cache.clear()).toBe(2);
    expect(cache.stats(0).size).toBe(0);
  });
});

describe("geo governance", () => {
  it("rejects when the daily budget for a cost class is exhausted", () => {
    const gov = createGovernance({ budgets: { cheap: 1 }, now: () => 0 });
    expect(gov.checkBudget("search")).toBeNull();
    gov.recordSuccess("neshan", "search");
    expect(gov.checkBudget("search")).toBe("BUDGET_EXCEEDED");
    // A different class is unaffected.
    expect(gov.checkBudget("routing")).toBeNull();
  });

  it("opens the circuit after consecutive retryable failures and closes after cooldown", () => {
    let t = 0;
    const gov = createGovernance({ failureThreshold: 2, cooldownMs: 1000, now: () => t });
    gov.recordFailure("neshan", "search", "TIMEOUT");
    expect(gov.checkCircuit("neshan", "search")).toBeNull();
    gov.recordFailure("neshan", "search", "TIMEOUT");
    expect(gov.checkCircuit("neshan", "search")).toBe("CIRCUIT_OPEN");
    t = 1000;
    expect(gov.checkCircuit("neshan", "search")).toBeNull();
  });

  it("does not trip the circuit on non-retryable failures", () => {
    const gov = createGovernance({ failureThreshold: 1, now: () => 0 });
    gov.recordFailure("neshan", "search", "INVALID_ARGUMENT");
    expect(gov.checkCircuit("neshan", "search")).toBeNull();
  });

  it("resets usage and circuits", () => {
    const gov = createGovernance({ now: () => 0 });
    gov.recordSuccess("neshan", "search");
    gov.recordFailure("neshan", "search", "TIMEOUT");
    gov.resetUsage();
    const snap = gov.snapshot();
    expect(snap.usage.search.calls).toBe(0);
    expect(snap.used.cheap).toBe(0);
    expect(snap.circuits).toEqual({});
  });
});

describe("neshan adapter", () => {
  it("parses search results through the existing parser", async () => {
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => ({
        items: [
          { title: "کافه", address: "تهران", location: { x: 51.389, y: 35.6892 } },
        ],
      })),
      readConfig: () => CONFIGURED,
    });
    const res = await adapter.geocoding!.search("کافه", { lat: 35.6892, lng: 51.389 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toEqual([
        { title: "کافه", address: "تهران", lat: 35.6892, lng: 51.389 },
      ]);
      expect(res.provider).toBe("neshan");
    }
  });

  it("maps a transport error to a GeoError", async () => {
    const adapter = createNeshanAdapter({
      transport: async () => {
        throw new GeoTransportError("TIMEOUT", 504);
      },
      readConfig: () => CONFIGURED,
    });
    const res = await adapter.geocoding!.search("x", { lat: 35, lng: 51 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("TIMEOUT");
      expect(res.error.status).toBe(504);
    }
  });

  it("parses directions into routes", async () => {
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => ({
        routes: [
          {
            overview_polyline: { points: "abc" },
            legs: [
              { distance: { value: 1000 }, duration: { value: 120, text: "۲ دقیقه" } },
            ],
          },
        ],
      })),
      readConfig: () => CONFIGURED,
    });
    const res = await adapter.routing!.directions({
      origin: { lat: 35.6892, lng: 51.389 },
      destination: { lat: 35.7, lng: 51.4 },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.routes[0]).toEqual({
        encodedPolyline: "abc",
        distanceMeters: 1000,
        durationSeconds: 120,
        durationText: "۲ دقیقه",
      });
    }
  });

  it("reports configured=false when no key is present", () => {
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => ({})),
      readConfig: () => UNCONFIGURED,
    });
    expect(adapter.configured).toBe(false);
  });
});

describe("geo registry", () => {
  function registryWith(provider: LocationProvider, opts: { budget?: number } = {}) {
    const cache = createGeoCache();
    const governance = createGovernance({
      budgets: opts.budget !== undefined ? { cheap: opts.budget } : undefined,
      now: () => 0,
    });
    return {
      registry: createGeoRegistry({ providers: [provider], cache, governance, now: () => 0 }),
      cache,
      governance,
    };
  }

  it("returns NOT_CONFIGURED when the provider has no key", async () => {
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => ({})),
      readConfig: () => UNCONFIGURED,
    });
    const { registry } = registryWith(adapter);
    const res = await registry.search("x", { lat: 35, lng: 51 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_CONFIGURED");
  });

  it("caches search results and reports cached=true on the second call", async () => {
    let calls = 0;
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => {
        calls += 1;
        return { items: [{ title: "A", address: "B", location: { x: 51, y: 35 } }] };
      }),
      readConfig: () => CONFIGURED,
    });
    const { registry } = registryWith(adapter);
    const first = await registry.search("q", { lat: 35, lng: 51 });
    const second = await registry.search("q", { lat: 35, lng: 51 });
    expect(first.ok && first.cached).toBe(false);
    expect(second.ok && second.cached).toBe(true);
    expect(calls).toBe(1);
  });

  it("never caches routing (live traffic)", async () => {
    let calls = 0;
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => {
        calls += 1;
        return { routes: [] };
      }),
      readConfig: () => CONFIGURED,
    });
    const { registry } = registryWith(adapter);
    const req = {
      origin: { lat: 35, lng: 51 },
      destination: { lat: 35.1, lng: 51.1 },
    };
    await registry.directions(req);
    await registry.directions(req);
    expect(calls).toBe(2);
  });

  it("rejects with BUDGET_EXCEEDED without calling the provider", async () => {
    let calls = 0;
    const adapter = createNeshanAdapter({
      transport: fakeTransport(() => {
        calls += 1;
        return { items: [] };
      }),
      readConfig: () => CONFIGURED,
    });
    const { registry } = registryWith(adapter, { budget: 0 });
    const res = await registry.search("q", { lat: 35, lng: 51 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("BUDGET_EXCEEDED");
    expect(calls).toBe(0);
  });

  it("fails over to the next configured provider on a retryable error", async () => {
    const failing = createNeshanAdapter({
      transport: async () => {
        throw new GeoTransportError("UPSTREAM_ERROR", 502);
      },
      readConfig: () => CONFIGURED,
    });
    const backup: LocationProvider = {
      id: "backup",
      displayName: "پشتیبان",
      configured: true,
      services: { search: true, geocoding: false, routing: false, region: false },
      enabled: { search: true, geocoding: false, routing: false, region: false },
      geocoding: {
        search: async () => ({
          ok: true,
          data: [{ title: "B", address: "C", lat: 35, lng: 51 }],
          provider: "backup",
          cached: false,
          latencyMs: 0,
        }),
        geocode: async () => ({ ok: true, data: null, provider: "backup", cached: false, latencyMs: 0 }),
        reverse: async () => ({ ok: true, data: null, provider: "backup", cached: false, latencyMs: 0 }),
      },
    };
    const cache = createGeoCache();
    const governance = createGovernance({ now: () => 0 });
    const registry = createGeoRegistry({
      providers: [failing, backup],
      cache,
      governance,
      now: () => 0,
    });
    const res = await registry.search("q", { lat: 35, lng: 51 });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.provider).toBe("backup");
  });

  it("maps error codes to HTTP statuses", () => {
    expect(geoHttpStatus("NOT_CONFIGURED")).toBe(503);
    expect(geoHttpStatus("BUDGET_EXCEEDED")).toBe(429);
    expect(geoHttpStatus("NO_ROUTE")).toBe(422);
    expect(geoHttpStatus("TIMEOUT")).toBe(504);
    expect(geoHttpStatus("INVALID_ARGUMENT")).toBe(400);
  });
});
