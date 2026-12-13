import { describe, expect, it } from "vitest";
import { googleMapsUrl, wazeUrl, neshanUrl, routingOptions } from "./routing";

/**
 * External routing deep links — pure URL builders. These must never emit a
 * fake link: no coordinates (and no label for Google) → null.
 */

describe("googleMapsUrl", () => {
  it("builds a navigate URL from coordinates", () => {
    const url = googleMapsUrl({ lat: 35.7, lng: 51.4 });
    expect(url).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=35.7,51.4&dir_action=navigate",
    );
  });

  it("falls back to an encoded label when coords are absent", () => {
    const url = googleMapsUrl({ lat: null, lng: null, label: "میدان درکه" });
    expect(url).toContain("destination=");
    expect(url).toContain(encodeURIComponent("میدان درکه"));
  });

  it("returns null with neither coords nor label", () => {
    expect(googleMapsUrl({ lat: null, lng: null })).toBeNull();
  });

  it("rejects out-of-range coordinates", () => {
    expect(googleMapsUrl({ lat: 200, lng: 51 })).toBeNull();
  });
});

describe("wazeUrl", () => {
  it("builds a navigate deep link from coordinates", () => {
    expect(wazeUrl({ lat: 35.7, lng: 51.4 })).toBe(
      "https://waze.com/ul?ll=35.7,51.4&navigate=yes",
    );
  });

  it("returns null without coordinates (Waze has no label form)", () => {
    expect(wazeUrl({ lat: null, lng: null, label: "جایی" })).toBeNull();
  });
});

describe("neshanUrl", () => {
  it("builds a map view link from coordinates", () => {
    expect(neshanUrl({ lat: 35.7, lng: 51.4 })).toBe(
      "https://neshan.org/maps/@35.7,51.4,16z",
    );
  });

  it("returns null without coordinates", () => {
    expect(neshanUrl({ lat: null, lng: null })).toBeNull();
  });
});

describe("routingOptions", () => {
  it("returns all three when coordinates exist", () => {
    const o = routingOptions({ lat: 35.7, lng: 51.4 });
    expect(o.google).not.toBeNull();
    expect(o.waze).not.toBeNull();
    expect(o.neshan).not.toBeNull();
  });

  it("returns only Google when just a label exists", () => {
    const o = routingOptions({ lat: null, lng: null, label: "درکه" });
    expect(o.google).not.toBeNull();
    expect(o.waze).toBeNull();
    expect(o.neshan).toBeNull();
  });

  it("returns all null when nothing is usable", () => {
    const o = routingOptions({ lat: null, lng: null });
    expect(o.google).toBeNull();
    expect(o.waze).toBeNull();
    expect(o.neshan).toBeNull();
  });
});
