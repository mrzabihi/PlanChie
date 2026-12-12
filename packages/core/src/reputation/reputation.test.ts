import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getRatingSummary,
  isEligible,
  listMyRatings,
  moderateRating,
  overallFromScores,
  submitRating,
  summarize,
  validateScores,
} from "./index";
import { devResetRatings, naturalKey } from "./dev-store";
import type { AnyRating, AttendanceProof } from "./types";

const RATER = "00000000-0000-4000-8000-0000000000r1".replace("r", "a");
const HOST = "00000000-0000-4000-8000-0000000000b2";
const PLAN = "00000000-0000-4000-8000-0000000000c3";
const CHANNEL = "00000000-0000-4000-8000-0000000000d4";

const proof: AttendanceProof = {
  membershipStatus: "attended",
  planId: PLAN,
  organizerId: HOST,
  channelId: CHANNEL,
};

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetRatings();
});
afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("eligibility", () => {
  it("requires checked_in or attended", () => {
    expect(isEligible({ membershipStatus: "attended", planId: PLAN })).toBe(true);
    expect(isEligible({ membershipStatus: "checked_in", planId: PLAN })).toBe(true);
    expect(isEligible({ membershipStatus: "confirmed" as never, planId: PLAN })).toBe(false);
    expect(isEligible(null)).toBe(false);
  });

  it("rejects a submit without verified attendance", () => {
    expect(() =>
      submitRating(RATER, {
        identity: "experience",
        targetId: PLAN,
        scores: { quality: 5, value: 4, organization: 4 },
        proof: null,
      }),
    ).toThrowError(/حضور/);
  });
});

describe("score validation", () => {
  it("accepts the exact dimensions", () => {
    const v = validateScores("experience", { quality: 5, value: 4, organization: 3 });
    expect(v.ok).toBe(true);
    expect(v.scores).toEqual({ quality: 5, value: 4, organization: 3 });
  });

  it("rejects an out-of-range score", () => {
    expect(validateScores("experience", { quality: 6, value: 4, organization: 3 }).ok).toBe(false);
    expect(validateScores("experience", { quality: 0, value: 4, organization: 3 }).ok).toBe(false);
  });

  it("rejects a missing dimension", () => {
    expect(validateScores("experience", { quality: 5, value: 4 }).ok).toBe(false);
  });

  it("rejects a cross-identity dimension", () => {
    // "trust" belongs to organizer, not experience
    expect(
      validateScores("experience", { quality: 5, value: 4, organization: 3, trust: 5 }).ok,
    ).toBe(false);
  });

  it("rejects a fractional score", () => {
    expect(validateScores("experience", { quality: 4.5, value: 4, organization: 3 }).ok).toBe(false);
  });
});

describe("overall", () => {
  it("is the rounded mean of dimensions", () => {
    expect(overallFromScores({ quality: 5, value: 4, organization: 4 })).toBe(4);
    expect(overallFromScores({ quality: 5, value: 5, organization: 4 })).toBe(5);
  });
});

describe("three identities stay independent", () => {
  it("experience rating targets the plan", () => {
    const { rating } = submitRating(RATER, {
      identity: "experience",
      targetId: PLAN,
      scores: { quality: 5, value: 4, organization: 4 },
      proof,
      planId: PLAN,
    });
    expect(rating.identity).toBe("experience");
    expect(rating.status).toBe("pending");
    if (rating.identity === "experience") expect(rating.planId).toBe(PLAN);
  });

  it("organizer rating targets the host, not the plan", () => {
    const { rating } = submitRating(RATER, {
      identity: "organizer",
      targetId: HOST,
      scores: { trust: 5, communication: 5, reliability: 4 },
      proof,
      planId: PLAN,
    });
    expect(rating.identity).toBe("organizer");
    if (rating.identity === "organizer") expect(rating.organizerId).toBe(HOST);
  });

  it("group rating targets the channel", () => {
    const { rating } = submitRating(RATER, {
      identity: "group",
      targetId: CHANNEL,
      scores: { welcome: 5, safety: 5, connection: 4 },
      proof,
      planId: PLAN,
    });
    expect(rating.identity).toBe("group");
    if (rating.identity === "group") expect(rating.channelId).toBe(CHANNEL);
  });

  it("a self-rating as organizer is rejected", () => {
    expect(() =>
      submitRating(HOST, {
        identity: "organizer",
        targetId: HOST,
        scores: { trust: 5, communication: 5, reliability: 5 },
        proof,
        planId: PLAN,
      }),
    ).toThrowError(/خودت/);
  });

  it("summaries never merge identities", () => {
    submitRating(RATER, {
      identity: "experience",
      targetId: PLAN,
      scores: { quality: 5, value: 5, organization: 5 },
      proof,
      planId: PLAN,
    });
    submitRating(RATER, {
      identity: "organizer",
      targetId: HOST,
      scores: { trust: 1, communication: 1, reliability: 1 },
      proof,
      planId: PLAN,
    });
    // approve both
    for (const r of listMyRatings(RATER)) {
      moderateRating(r.identity, naturalKey(r), "approved");
    }
    const exp = getRatingSummary("experience", PLAN);
    const org = getRatingSummary("organizer", HOST);
    expect(exp.average).toBe(5);
    expect(org.average).toBe(1);
    // experience summary must not see the organizer's 1s
    expect(exp.count).toBe(1);
    expect(org.count).toBe(1);
  });
});

describe("moderation", () => {
  it("only approved ratings count toward the summary", () => {
    submitRating(RATER, {
      identity: "experience",
      targetId: PLAN,
      scores: { quality: 5, value: 5, organization: 5 },
      proof,
      planId: PLAN,
    });
    // pending → not counted
    expect(getRatingSummary("experience", PLAN).count).toBe(0);
    const [r] = listMyRatings(RATER);
    moderateRating(r!.identity, naturalKey(r!), "approved");
    expect(getRatingSummary("experience", PLAN).count).toBe(1);
  });

  it("a rejected rating is excluded", () => {
    submitRating(RATER, {
      identity: "experience",
      targetId: PLAN,
      scores: { quality: 5, value: 5, organization: 5 },
      proof,
      planId: PLAN,
    });
    const [r] = listMyRatings(RATER);
    moderateRating(r!.identity, naturalKey(r!), "rejected");
    expect(getRatingSummary("experience", PLAN).count).toBe(0);
  });
});

describe("idempotent submit", () => {
  it("a second submit updates rather than duplicates", () => {
    const first = submitRating(RATER, {
      identity: "experience",
      targetId: PLAN,
      scores: { quality: 3, value: 3, organization: 3 },
      proof,
      planId: PLAN,
    });
    expect(first.updated).toBe(false);
    const second = submitRating(RATER, {
      identity: "experience",
      targetId: PLAN,
      scores: { quality: 5, value: 5, organization: 5 },
      proof,
      planId: PLAN,
    });
    expect(second.updated).toBe(true);
    expect(second.rating.id).toBe(first.rating.id);
    expect(listMyRatings(RATER)).toHaveLength(1);
  });
});

describe("summarize", () => {
  it("computes distribution + dimension means from approved only", () => {
    const rows: AnyRating[] = [
      {
        identity: "experience",
        id: "1",
        raterId: "a",
        planId: PLAN,
        occurrenceId: null,
        scores: { quality: 5, value: 4, organization: 4 },
        overall: 4,
        comment: null,
        status: "approved",
        source: "verified_attendance",
        checkedAt: new Date().toISOString(),
        confidence: 1,
        createdAt: new Date().toISOString(),
      },
      {
        identity: "experience",
        id: "2",
        raterId: "b",
        planId: PLAN,
        occurrenceId: null,
        scores: { quality: 3, value: 3, organization: 3 },
        overall: 3,
        comment: null,
        status: "approved",
        source: "verified_attendance",
        checkedAt: new Date().toISOString(),
        confidence: 1,
        createdAt: new Date().toISOString(),
      },
    ];
    const s = summarize("experience", rows);
    expect(s.count).toBe(2);
    expect(s.average).toBe(3.5);
    expect(s.distribution[4]).toBe(1);
    expect(s.distribution[3]).toBe(1);
    expect(s.dimensions.quality).toBe(4);
  });
});
