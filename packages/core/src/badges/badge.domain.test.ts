import { describe, expect, it } from "vitest";
import {
  BADGE_CATALOGUE,
  earnedBadgeIds,
  evaluateBadges,
  newlyEarnedBadges,
  type BadgeActivity,
} from "./badge.domain";

/**
 * Badge / stamp rule engine — pure rules over real activity. These tests pin
 * the thresholds, the honest "no fabricated reward" behaviour, and idempotent
 * issuance (a held badge is never re-issued).
 */

function activity(overrides: Partial<BadgeActivity> = {}): BadgeActivity {
  return {
    verifiedCheckIns: 0,
    distinctWorlds: 0,
    hostedCompleted: 0,
    paidDonations: 0,
    weeklyStreak: 0,
    ...overrides,
  };
}

describe("evaluateBadges", () => {
  it("awards nothing for an empty snapshot", () => {
    expect(evaluateBadges(activity())).toEqual([]);
  });

  it("awards first_step at the first verified check-in", () => {
    expect(earnedBadgeIds(activity({ verifiedCheckIns: 1 }))).toContain("first_step");
  });

  it("awards explorer at five verified check-ins", () => {
    expect(earnedBadgeIds(activity({ verifiedCheckIns: 4 }))).not.toContain("explorer");
    expect(earnedBadgeIds(activity({ verifiedCheckIns: 5 }))).toContain("explorer");
  });

  it("awards world_walker at three distinct worlds", () => {
    expect(earnedBadgeIds(activity({ distinctWorlds: 2 }))).not.toContain("world_walker");
    expect(earnedBadgeIds(activity({ distinctWorlds: 3 }))).toContain("world_walker");
  });

  it("awards host after one completed hosted experience", () => {
    expect(earnedBadgeIds(activity({ hostedCompleted: 1 }))).toContain("host");
  });

  it("never awards supporter without a paid donation", () => {
    expect(earnedBadgeIds(activity({ paidDonations: 0 }))).not.toContain("supporter");
    expect(earnedBadgeIds(activity({ paidDonations: 1 }))).toContain("supporter");
  });

  it("awards regular at a four-week streak", () => {
    expect(earnedBadgeIds(activity({ weeklyStreak: 3 }))).not.toContain("regular");
    expect(earnedBadgeIds(activity({ weeklyStreak: 4 }))).toContain("regular");
  });

  it("returns badges in catalogue order with a Persian reason each", () => {
    const badges = evaluateBadges(
      activity({ verifiedCheckIns: 5, distinctWorlds: 3, hostedCompleted: 1 }),
    );
    const order = BADGE_CATALOGUE.map((b) => b.id);
    const returned = badges.map((b) => b.id);
    expect(returned).toEqual([...returned].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    for (const b of badges) {
      expect(b.reason.length).toBeGreaterThan(0);
      expect(b.reason).not.toMatch(/[.\-–—]/);
    }
  });
});

describe("newlyEarnedBadges — idempotent issuance", () => {
  it("returns only badges not already held", () => {
    const a = activity({ verifiedCheckIns: 5, distinctWorlds: 3 });
    const fresh = newlyEarnedBadges(a, ["first_step"]);
    const ids = fresh.map((b) => b.id);
    expect(ids).not.toContain("first_step");
    expect(ids).toContain("explorer");
    expect(ids).toContain("world_walker");
  });

  it("returns nothing when every earned badge is already held", () => {
    const a = activity({ verifiedCheckIns: 1 });
    expect(newlyEarnedBadges(a, ["first_step"])).toEqual([]);
  });
});
