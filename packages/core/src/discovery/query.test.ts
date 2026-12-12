import { describe, it, expect } from "vitest";
import { parseDiscoveryFilters } from "./query";

function sp(qs: string): URLSearchParams {
  return new URLSearchParams(qs);
}

describe("parseDiscoveryFilters", () => {
  it("empty query yields no filters", () => {
    expect(parseDiscoveryFilters(sp(""))).toEqual({});
  });

  it("regression: bare ?lat=&lng= must NOT become (0,0)", () => {
    expect(parseDiscoveryFilters(sp("lat=&lng="))).toEqual({});
    expect(parseDiscoveryFilters(sp("lat=&lng=")).lat).toBeUndefined();
    expect(parseDiscoveryFilters(sp("lat=&lng=")).lng).toBeUndefined();
  });

  it("regression: a single missing param must NOT default the other to 0", () => {
    expect(parseDiscoveryFilters(sp("lat=35.7"))).toEqual({});
  });

  it("accepts a valid coordinate pair", () => {
    expect(parseDiscoveryFilters(sp("lat=35.6892&lng=51.389"))).toEqual({
      lat: 35.6892,
      lng: 51.389,
    });
  });

  it("accepts radiusKm only with a valid coordinate pair", () => {
    expect(parseDiscoveryFilters(sp("lat=35.7&lng=51.4&radiusKm=10"))).toEqual({
      lat: 35.7,
      lng: 51.4,
      radiusKm: 10,
    });
    // radius without coords is ignored
    expect(parseDiscoveryFilters(sp("radiusKm=10"))).toEqual({});
    // non-positive radius is ignored
    expect(parseDiscoveryFilters(sp("lat=35.7&lng=51.4&radiusKm=0"))).toEqual({
      lat: 35.7,
      lng: 51.4,
    });
  });

  it("rejects non-finite coordinates", () => {
    expect(parseDiscoveryFilters(sp("lat=abc&lng=51.4"))).toEqual({});
    expect(parseDiscoveryFilters(sp("lat=35.7&lng="))).toEqual({});
  });

  it("whitelists the when lens", () => {
    expect(parseDiscoveryFilters(sp("when=now")).when).toBe("now");
    expect(parseDiscoveryFilters(sp("when=tonight")).when).toBe("tonight");
    expect(parseDiscoveryFilters(sp("when=week")).when).toBe("week");
    expect(parseDiscoveryFilters(sp("when=soon")).when).toBe("soon");
    expect(parseDiscoveryFilters(sp("when=yesterday")).when).toBeUndefined();
  });

  it("trims world and drops blank", () => {
    expect(parseDiscoveryFilters(sp("world=  فرهنگ  ")).world).toBe("فرهنگ");
    expect(parseDiscoveryFilters(sp("world=   ")).world).toBeUndefined();
  });

  it("parses freeOnly", () => {
    expect(parseDiscoveryFilters(sp("freeOnly=1")).freeOnly).toBe(true);
    expect(parseDiscoveryFilters(sp("freeOnly=0")).freeOnly).toBeUndefined();
  });

  it("whitelists the delivery-mode lens", () => {
    expect(parseDiscoveryFilters(sp("delivery=onsite")).deliveryMode).toBe("onsite");
    expect(parseDiscoveryFilters(sp("delivery=online")).deliveryMode).toBe("online");
    expect(parseDiscoveryFilters(sp("delivery=hybrid")).deliveryMode).toBe("hybrid");
    expect(parseDiscoveryFilters(sp("delivery=teleport")).deliveryMode).toBeUndefined();
    expect(parseDiscoveryFilters(sp("delivery=")).deliveryMode).toBeUndefined();
  });

  it("whitelists the price lens", () => {
    expect(parseDiscoveryFilters(sp("price=free")).price).toBe("free");
    expect(parseDiscoveryFilters(sp("price=paid")).price).toBe("paid");
    expect(parseDiscoveryFilters(sp("price=all")).price).toBeUndefined();
    expect(parseDiscoveryFilters(sp("price=")).price).toBeUndefined();
  });

  it("parses and trims the free-text query", () => {
    expect(parseDiscoveryFilters(sp("q=  کتابخوانی  ")).q).toBe("کتابخوانی");
    expect(parseDiscoveryFilters(sp("q=   ")).q).toBeUndefined();
    expect(parseDiscoveryFilters(sp("q=")).q).toBeUndefined();
  });

  it("caps limit at 50", () => {
    expect(parseDiscoveryFilters(sp("limit=10")).limit).toBe(10);
    expect(parseDiscoveryFilters(sp("limit=999")).limit).toBe(50);
    expect(parseDiscoveryFilters(sp("limit=0")).limit).toBeUndefined();
    expect(parseDiscoveryFilters(sp("limit=abc")).limit).toBeUndefined();
  });
});
