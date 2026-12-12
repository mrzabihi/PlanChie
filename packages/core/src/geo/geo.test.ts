import { describe, expect, it } from "vitest";
import {
  latLngToLngLat,
  lngLatToLatLng,
  latLngToNeshan,
  lngLatToNeshan,
  parseLatLng,
  parseLngLat,
  waypointsToNeshan,
  parseWaypoints,
  roundLatLng,
  isValidLatLng,
} from "./coordinates";
import { neshanStatusToCode, neshanMessageFa, neshanError } from "./errors";
import { readNeshanConfig, neshanGate } from "./config";
import { buildQueryString, buildNeshanRequest } from "./http";
import { searchRequestSpec, parseSearchResponse } from "./search";
import { directionRequestSpec, parseDirectionResponse } from "./routing";

describe("coordinates — conversion", () => {
  it("converts {lat,lng} → [lng,lat] (MapLibre order)", () => {
    expect(latLngToLngLat(35.6892, 51.389)).toEqual([51.389, 35.6892]);
  });

  it("converts [lng,lat] → {lat,lng}", () => {
    expect(lngLatToLatLng(51.389, 35.6892)).toEqual({ lat: 35.6892, lng: 51.389 });
  });

  it("round-trips without loss", () => {
    const [lng, lat] = latLngToLngLat(35.6892, 51.389);
    expect(lngLatToLatLng(lng, lat)).toEqual({ lat: 35.6892, lng: 51.389 });
  });

  it("formats Neshan request params as lat,lng", () => {
    expect(latLngToNeshan(35.6892, 51.389)).toBe("35.6892,51.389");
    expect(lngLatToNeshan(51.389, 35.6892)).toBe("35.6892,51.389");
  });
});

describe("coordinates — validation & parsing", () => {
  it("rejects out-of-range values", () => {
    expect(isValidLatLng(91, 0)).toBe(false);
    expect(isValidLatLng(0, 181)).toBe(false);
    expect(isValidLatLng(35, 51)).toBe(true);
  });

  it("parses a valid lat,lng string", () => {
    expect(parseLatLng("35.6892,51.389")).toEqual({ lat: 35.6892, lng: 51.389 });
    expect(parseLatLng("35.6892, 51.389")).toEqual({ lat: 35.6892, lng: 51.389 });
  });

  it("returns null on malformed input (never throws)", () => {
    expect(parseLatLng(null)).toBeNull();
    expect(parseLatLng("")).toBeNull();
    expect(parseLatLng("abc")).toBeNull();
    expect(parseLatLng("35.6892")).toBeNull();
    expect(parseLatLng("35,51,1")).toBeNull();
    expect(parseLatLng("999,51")).toBeNull();
  });

  it("parses a [lng,lat] pair", () => {
    expect(parseLngLat([51.389, 35.6892])).toEqual({ lat: 35.6892, lng: 51.389 });
    expect(parseLngLat([181, 35])).toBeNull();
  });

  it("rounds to 6 decimals", () => {
    expect(roundLatLng(35.68921234, 51.38898765)).toEqual({ lat: 35.689212, lng: 51.388988 });
  });
});

describe("coordinates — waypoints", () => {
  it("joins points with pipes", () => {
    expect(
      waypointsToNeshan([
        { lat: 35.1, lng: 51.1 },
        { lat: 35.2, lng: 51.2 },
      ]),
    ).toBe("35.1,51.1|35.2,51.2");
  });

  it("round-trips waypoints (dropping invalid)", () => {
    expect(parseWaypoints("35.1,51.1|bad|35.2,51.2")).toEqual([
      { lat: 35.1, lng: 51.1 },
      { lat: 35.2, lng: 51.2 },
    ]);
  });
});

describe("errors — taxonomy", () => {
  it("maps upstream statuses to stable codes", () => {
    expect(neshanStatusToCode(470)).toBe("COORD_PARSE");
    expect(neshanStatusToCode(480)).toBe("KEY_INVALID");
    expect(neshanStatusToCode(482)).toBe("RATE_LIMITED");
    expect(neshanStatusToCode(485)).toBe("SERVICE_DISABLED");
    expect(neshanStatusToCode(599)).toBe("UNKNOWN");
  });

  it("every code has a non-empty Persian message", () => {
    const codes = [
      "NOT_CONFIGURED",
      "SERVICE_DISABLED",
      "INVALID_ARGUMENT",
      "COORD_PARSE",
      "KEY_INVALID",
      "LIMIT_EXCEEDED",
      "RATE_LIMITED",
      "SERVICE_FORBIDDEN",
      "UPSTREAM_ERROR",
      "TIMEOUT",
      "NO_ROUTE",
      "UNKNOWN",
    ] as const;
    for (const c of codes) {
      expect(neshanMessageFa(c).length).toBeGreaterThan(0);
    }
  });

  it("builds an error shape with status", () => {
    expect(neshanError("NO_ROUTE", 404)).toEqual({
      code: "NO_ROUTE",
      status: 404,
      message_fa: "مسیری بین این نقاط پیدا نشد.",
    });
  });
});

describe("config — env + gate", () => {
  it("reports unconfigured with no key", () => {
    const c = readNeshanConfig({});
    expect(c.configured).toBe(false);
    expect(c.serviceKey).toBeNull();
    expect(neshanGate(c, "search")).toEqual({
      code: "NOT_CONFIGURED",
      status: 503,
      message_fa: "سرویس نقشه هنوز پیکربندی نشده است.",
    });
  });

  it("reads a key and defaults services on", () => {
    const c = readNeshanConfig({ NESHAN_SERVICE_API_KEY: "abc" });
    expect(c.configured).toBe(true);
    expect(c.services.search).toBe(true);
    expect(neshanGate(c, "search")).toBeNull();
  });

  it("honors env kill-switches", () => {
    const c = readNeshanConfig({
      NESHAN_SERVICE_API_KEY: "abc",
      NESHAN_SEARCH_ENABLED: "0",
    });
    expect(c.services.search).toBe(false);
    expect(neshanGate(c, "search")?.code).toBe("SERVICE_DISABLED");
  });

  it("reads a custom base URL and timeout", () => {
    const c = readNeshanConfig({
      NESHAN_SERVICE_API_KEY: "abc",
      NESHAN_BASE_URL: "https://example.test",
      NESHAN_TIMEOUT_MS: "3000",
    });
    expect(c.baseUrl).toBe("https://example.test");
    expect(c.timeoutMs).toBe(3000);
  });
});

describe("http — request builder", () => {
  it("encodes query params (comma + pipe)", () => {
    const qs = buildQueryString({ type: "car", waypoints: "35.1,51.1|35.2,51.2" });
    expect(qs).toBe("type=car&waypoints=35.1%2C51.1%7C35.2%2C51.2");
  });

  it("drops empty values and builds a full request", () => {
    const req = buildNeshanRequest(
      "https://api.neshan.org",
      { path: "/v5/reverse", params: { lat: 35.6, lng: 51.4, skip: undefined } },
      "SECRET",
    );
    expect(req.url).toBe("https://api.neshan.org/v5/reverse?lat=35.6&lng=51.4");
    expect(req.headers).toEqual({ "Api-Key": "SECRET", Accept: "application/json" });
  });
});

describe("search — spec & parse", () => {
  it("builds the q JSON and parses results defensively", () => {
    const spec = searchRequestSpec("کافه", 35.6892, 51.389);
    expect(spec.path).toBe("/v3/search");
    const q = JSON.parse(String(spec.params?.q));
    expect(q).toEqual({ term: "کافه", center: { latitude: 35.6892, longitude: 51.389 } });

    const parsed = parseSearchResponse({
      items: [
        { title: "کافه‌ای", address: "تهران", location: { x: 51.39, y: 35.69 } },
        { title: "بدون مکان" },
        "garbage",
      ],
    });
    expect(parsed).toEqual([{ title: "کافه‌ای", address: "تهران", lat: 35.69, lng: 51.39 }]);
  });
});

describe("routing — direction parse", () => {
  it("sums legs and reads the encoded polyline", () => {
    const result = parseDirectionResponse({
      routes: [
        {
          overview_polyline: { points: "encoded" },
          legs: [
            { distance: { value: 1000 }, duration: { value: 300, text: "5 دقیقه" } },
            { distance: { value: 500 }, duration: { value: 120, text: "2 دقیقه" } },
          ],
        },
      ],
    });
    expect(result.routes).toEqual([
      { encodedPolyline: "encoded", distanceMeters: 1500, durationSeconds: 420, durationText: "2 دقیقه" },
    ]);
  });

  it("defaults alternative=true and uses lat,lng origin/destination", () => {
    const spec = directionRequestSpec({
      origin: { lat: 35.1, lng: 51.1 },
      destination: { lat: 35.2, lng: 51.2 },
    });
    expect(spec.params?.alternative).toBe(true);
    expect(spec.params?.origin).toBe("35.1,51.1");
    expect(spec.params?.destination).toBe("35.2,51.2");
  });
});
