import { describe, expect, it } from "vitest";
import { evaluateAllStamps, evaluateStamp, type ActivitySnapshot } from "./conditions";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-14T12:00:00Z");

function base(over: Partial<ActivitySnapshot> = {}): ActivitySnapshot {
  return {
    userId: "u1",
    accountCreatedAt: new Date(NOW - 60 * DAY).toISOString(),
    profileComplete: false,
    participations: [],
    groupsJoined: 0,
    memoriesCreated: 0,
    publishedPlans: 0,
    completedHostedPlans: 0,
    ratingsGiven: 0,
    now: NOW,
    ...over,
  };
}

function part(over: Partial<ActivitySnapshot["participations"][number]> = {}) {
  return {
    planId: "p1",
    world: "طبیعت",
    tags: [] as string[],
    startsAt: "2026-12-01T06:00:00Z",
    endsAt: "2026-12-01T09:00:00Z",
    scope: "group",
    verified: true,
    ...over,
  };
}

describe("stamp conditions", () => {
  it("PC-001 always true once a snapshot exists", () => {
    expect(evaluateStamp("PC-001", base())).toBe(true);
  });

  it("PC-002 requires a complete profile", () => {
    expect(evaluateStamp("PC-002", base({ profileComplete: false }))).toBe(false);
    expect(evaluateStamp("PC-002", base({ profileComplete: true }))).toBe(true);
  });

  it("PC-003 needs 7 days + an activity", () => {
    expect(evaluateStamp("PC-003", base({ accountCreatedAt: new Date(NOW - 3 * DAY).toISOString() }))).toBe(false);
    expect(evaluateStamp("PC-003", base({ accountCreatedAt: new Date(NOW - 8 * DAY).toISOString() }))).toBe(false);
    expect(
      evaluateStamp(
        "PC-003",
        base({ accountCreatedAt: new Date(NOW - 8 * DAY).toISOString(), participations: [part()] }),
      ),
    ).toBe(true);
  });

  it("PC-004 needs 30 days + 2 participations", () => {
    expect(evaluateStamp("PC-004", base({ participations: [part(), part({ planId: "p2" })] }))).toBe(true);
    expect(evaluateStamp("PC-004", base({ participations: [part()] }))).toBe(false);
  });

  it("PC-005 fires on the first participation", () => {
    expect(evaluateStamp("PC-005", base({ participations: [part()] }))).toBe(true);
  });

  it("PC-006 needs verified attendance across two weeks", () => {
    const sameWeek = [
      part({ startsAt: "2026-12-01T06:00:00Z" }),
      part({ planId: "p2", startsAt: "2026-12-02T06:00:00Z" }),
    ];
    expect(evaluateStamp("PC-006", base({ participations: sameWeek }))).toBe(false);
    const twoWeeks = [
      part({ startsAt: "2026-12-01T06:00:00Z" }),
      part({ planId: "p2", startsAt: "2026-12-10T06:00:00Z" }),
    ];
    expect(evaluateStamp("PC-006", base({ participations: twoWeeks }))).toBe(true);
  });

  it("PC-006 ignores unverified participations", () => {
    const unverified = [
      part({ startsAt: "2026-12-01T06:00:00Z", verified: false }),
      part({ planId: "p2", startsAt: "2026-12-10T06:00:00Z", verified: false }),
    ];
    expect(evaluateStamp("PC-006", base({ participations: unverified }))).toBe(false);
  });

  it("PC-007 needs two weekend attendances (Thu/Fri Tehran)", () => {
    // 2026-12-04 is a Friday; 2026-12-03 is a Thursday.
    const fri = part({ startsAt: "2026-12-04T10:00:00Z" });
    const thu = part({ planId: "p2", startsAt: "2026-12-03T10:00:00Z" });
    expect(evaluateStamp("PC-007", base({ participations: [fri, thu] }))).toBe(true);
    expect(evaluateStamp("PC-007", base({ participations: [fri] }))).toBe(false);
  });

  it("PC-008 fires on a morning plan (05–11 Tehran)", () => {
    // 06:00Z = 09:30 Tehran → morning.
    expect(evaluateStamp("PC-008", base({ participations: [part({ startsAt: "2026-12-01T06:00:00Z" })] }))).toBe(true);
    // 12:00Z = 15:30 Tehran → not morning.
    expect(evaluateStamp("PC-008", base({ participations: [part({ startsAt: "2026-12-01T12:00:00Z" })] }))).toBe(false);
  });

  it("PC-009 fires on a night plan or the night world", () => {
    expect(evaluateStamp("PC-009", base({ participations: [part({ world: "شبانه" })] }))).toBe(true);
    // 18:00Z = 21:30 Tehran → night.
    expect(evaluateStamp("PC-009", base({ participations: [part({ startsAt: "2026-12-01T18:00:00Z" })] }))).toBe(true);
  });

  it("PC-010 needs five verified experiences", () => {
    const five = Array.from({ length: 5 }, (_, i) => part({ planId: `p${i}` }));
    expect(evaluateStamp("PC-010", base({ participations: five }))).toBe(true);
    expect(evaluateStamp("PC-010", base({ participations: five.slice(0, 4) }))).toBe(false);
  });

  it("PC-011 fires on the first nature plan", () => {
    expect(evaluateStamp("PC-011", base({ participations: [part({ world: "طبیعت" })] }))).toBe(true);
    expect(evaluateStamp("PC-011", base({ participations: [part({ world: "فرهنگ" })] }))).toBe(false);
  });

  it("PC-012 needs two cafe-tagged plans (needs_data)", () => {
    const cafe = [part({ tags: ["کافه"] }), part({ planId: "p2", tags: ["کافه"] })];
    expect(evaluateStamp("PC-012", base({ participations: cafe }))).toBe(true);
    expect(evaluateStamp("PC-012", base({ participations: [part()] }))).toBe(false);
  });

  it("PC-015 fires on the culture world", () => {
    expect(evaluateStamp("PC-015", base({ participations: [part({ world: "فرهنگ" })] }))).toBe(true);
  });

  it("PC-018 needs two distinct worlds", () => {
    const two = [part({ world: "طبیعت" }), part({ planId: "p2", world: "فرهنگ" })];
    expect(evaluateStamp("PC-018", base({ participations: two }))).toBe(true);
    expect(evaluateStamp("PC-018", base({ participations: [part({ world: "طبیعت" })] }))).toBe(false);
  });

  it("PC-019 fires when a new world appears after the first", () => {
    const ordered = [
      part({ startsAt: "2026-12-01T06:00:00Z", world: "طبیعت" }),
      part({ planId: "p2", startsAt: "2026-12-05T06:00:00Z", world: "فرهنگ" }),
    ];
    expect(evaluateStamp("PC-019", base({ participations: ordered }))).toBe(true);
    expect(evaluateStamp("PC-019", base({ participations: [ordered[0]!] }))).toBe(false);
  });

  it("PC-020 fires on a sunrise nature plan (04–08 Tehran)", () => {
    // 03:00Z = 06:30 Tehran.
    expect(evaluateStamp("PC-020", base({ participations: [part({ world: "طبیعت", startsAt: "2026-12-01T03:00:00Z" })] }))).toBe(true);
    expect(evaluateStamp("PC-020", base({ participations: [part({ world: "طبیعت", startsAt: "2026-12-01T12:00:00Z" })] }))).toBe(false);
  });

  it("PC-021/022 track group membership", () => {
    expect(evaluateStamp("PC-021", base({ groupsJoined: 1 }))).toBe(true);
    expect(evaluateStamp("PC-022", base({ groupsJoined: 2 }))).toBe(false);
    expect(evaluateStamp("PC-022", base({ groupsJoined: 3 }))).toBe(true);
  });

  it("PC-023/024 never fire (friend model absent)", () => {
    expect(evaluateStamp("PC-023", base({ participations: [part(), part({ planId: "p2" })] }))).toBe(false);
    expect(evaluateStamp("PC-024", base({ participations: [part()] }))).toBe(false);
  });

  it("PC-025 fires on the first memory", () => {
    expect(evaluateStamp("PC-025", base({ memoriesCreated: 1 }))).toBe(true);
  });

  it("PC-026 needs three group-scoped verified participations", () => {
    const three = Array.from({ length: 3 }, (_, i) => part({ planId: `p${i}`, scope: "group" }));
    expect(evaluateStamp("PC-026", base({ participations: three }))).toBe(true);
    const selfScope = Array.from({ length: 3 }, (_, i) => part({ planId: `p${i}`, scope: "self" }));
    expect(evaluateStamp("PC-026", base({ participations: selfScope }))).toBe(false);
  });

  it("PC-027/028 track published plans", () => {
    expect(evaluateStamp("PC-027", base({ publishedPlans: 1 }))).toBe(true);
    expect(evaluateStamp("PC-028", base({ publishedPlans: 2 }))).toBe(false);
    expect(evaluateStamp("PC-028", base({ publishedPlans: 3 }))).toBe(true);
  });

  it("PC-029 needs two completed hosted plans", () => {
    expect(evaluateStamp("PC-029", base({ completedHostedPlans: 2 }))).toBe(true);
    expect(evaluateStamp("PC-029", base({ completedHostedPlans: 1 }))).toBe(false);
  });

  it("PC-030 needs three ratings", () => {
    expect(evaluateStamp("PC-030", base({ ratingsGiven: 3 }))).toBe(true);
    expect(evaluateStamp("PC-030", base({ ratingsGiven: 2 }))).toBe(false);
  });

  it("evaluateAllStamps returns only met ids", () => {
    const ids = evaluateAllStamps(base({ profileComplete: true, groupsJoined: 1 }));
    expect(ids).toContain("PC-001");
    expect(ids).toContain("PC-002");
    expect(ids).toContain("PC-021");
    expect(ids).not.toContain("PC-010");
  });

  it("unknown id evaluates false", () => {
    expect(evaluateStamp("PC-999", base())).toBe(false);
  });
});
