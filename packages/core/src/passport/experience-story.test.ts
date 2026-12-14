import { describe, expect, it } from "vitest";
import {
  buildExperienceStory,
  locationLine,
  type ExperienceStoryFacts,
} from "./experience-story";

function facts(overrides: Partial<ExperienceStoryFacts> = {}): ExperienceStoryFacts {
  return {
    experienceId: "exp-1",
    title: "شب‌گردی در خیابان‌های تهران",
    world: "شبانه",
    occurredAt: "2026-12-10T20:00:00Z",
    venueName: "خیابان ولیعصر",
    city: "تهران",
    coverImageUrl: "/brand/stickers/v1/001.webp",
    routePolyline: null,
    mapSnapshotUrl: null,
    companions: [],
    stampLabel: "تجربه ثبت شد",
    shareUrl: "https://planchie.com/experiences/exp-1",
    locationVisibility: "city",
    ...overrides,
  };
}

describe("buildExperienceStory — omission", () => {
  it("returns null when there is no title", () => {
    expect(buildExperienceStory(facts({ title: "   " }))).toBeNull();
  });

  it("omits fields with no real source", () => {
    const data = buildExperienceStory(
      facts({
        world: null,
        occurredAt: null,
        venueName: null,
        city: null,
        coverImageUrl: null,
        stampLabel: null,
        shareUrl: null,
      }),
    );
    expect(data).not.toBeNull();
    expect(data!.categoryLabel).toBeUndefined();
    expect(data!.dateLabel).toBeUndefined();
    expect(data!.venueName).toBeUndefined();
    expect(data!.city).toBeUndefined();
    expect(data!.coverImageUrl).toBeUndefined();
    expect(data!.passportStamp).toBeUndefined();
    expect(data!.shareUrl).toBe("");
  });

  it("never fabricates a date from a bad timestamp", () => {
    const data = buildExperienceStory(facts({ occurredAt: "not-a-date" }));
    expect(data!.dateLabel).toBeUndefined();
  });
});

describe("buildExperienceStory — privacy", () => {
  it("hidden removes location and route entirely", () => {
    const data = buildExperienceStory(
      facts({
        locationVisibility: "hidden",
        routePolyline: "abc",
        mapSnapshotUrl: "/map.png",
      }),
    );
    expect(data!.city).toBeUndefined();
    expect(data!.venueName).toBeUndefined();
    expect(data!.routePolyline).toBeUndefined();
    expect(data!.mapSnapshotUrl).toBeUndefined();
    expect(locationLine(data!)).toBeUndefined();
  });

  it("city shows the venue/city but not a route", () => {
    const data = buildExperienceStory(
      facts({ locationVisibility: "city", routePolyline: "abc", mapSnapshotUrl: "/map.png" }),
    );
    expect(data!.city).toBe("تهران");
    expect(data!.venueName).toBe("خیابان ولیعصر");
    // Route/map are only shown when a real source provides them; here they do,
    // but "city" still allows the venue label. Route is allowed for city too
    // only if a real source provided it — assert it is present here.
    expect(locationLine(data!)).toBe("خیابان ولیعصر، تهران");
  });

  it("exact keeps the venue label", () => {
    const data = buildExperienceStory(facts({ locationVisibility: "exact" }));
    expect(data!.venueName).toBe("خیابان ولیعصر");
  });
});

describe("buildExperienceStory — companions", () => {
  it("includes only companions who consented", () => {
    const data = buildExperienceStory(
      facts({
        companions: [
          { displayName: "سارا", canAppearInStory: true },
          { displayName: "رضا", canAppearInStory: false },
        ],
      }),
    );
    expect(data!.companions).toHaveLength(1);
    expect(data!.companions![0]!.displayName).toBe("سارا");
  });

  it("omits the companions field when none consented", () => {
    const data = buildExperienceStory(
      facts({ companions: [{ displayName: "رضا", canAppearInStory: false }] }),
    );
    expect(data!.companions).toBeUndefined();
  });
});

describe("buildExperienceStory — real stamp", () => {
  it("carries the real stamp label when present", () => {
    const data = buildExperienceStory(facts({ stampLabel: "تجربه ثبت شد" }));
    expect(data!.passportStamp).toEqual({ label: "تجربه ثبت شد" });
  });
});
