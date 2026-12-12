import { describe, it, expect } from "vitest";
import { Occurrence, type OccurrenceProps } from "./occurrence.entity";
import { decideAdmission, tryReserveSeat } from "./occurrence.domain";

const now = new Date("2026-12-06T18:00:00+03:30");

function occ(overrides: Partial<OccurrenceProps> = {}): Occurrence {
  return Occurrence.fromPersistence({
    id: "o1",
    planId: "p1",
    status: "open",
    timezone: "Asia/Tehran",
    startsAt: new Date("2026-12-06T20:00:00+03:30"),
    endsAt: new Date("2026-12-06T22:00:00+03:30"),
    capacity: 10,
    seatsTaken: 0,
    ...overrides,
  });
}

describe("Occurrence entity", () => {
  it("isFull only when capacity set and reached", () => {
    expect(occ({ capacity: 10, seatsTaken: 10 }).isFull()).toBe(true);
    expect(occ({ capacity: 10, seatsTaken: 9 }).isFull()).toBe(false);
    expect(occ({ capacity: null, seatsTaken: 99 }).isFull()).toBe(false);
  });

  it("remainingSeats is null when unlimited, else capacity-seats", () => {
    expect(occ({ capacity: 10, seatsTaken: 4 }).remainingSeats()).toBe(6);
    expect(occ({ capacity: null, seatsTaken: 4 }).remainingSeats()).toBeNull();
    expect(occ({ capacity: 10, seatsTaken: 12 }).remainingSeats()).toBe(0);
  });

  it("isLive: started and not yet ended", () => {
    expect(
      occ({
        startsAt: new Date("2026-12-06T17:00:00+03:30"),
        endsAt: new Date("2026-12-06T21:00:00+03:30"),
      }).isLive(now),
    ).toBe(true);
    expect(
      occ({ startsAt: new Date("2026-12-06T19:00:00+03:30") }).isLive(now),
    ).toBe(false);
    expect(occ({ startsAt: null }).isLive(now)).toBe(false);
  });

  it("hasEnded / isClosed", () => {
    expect(occ({ endsAt: new Date("2026-12-06T12:00:00+03:30") }).hasEnded(now)).toBe(true);
    expect(occ({ status: "cancelled" }).isClosed()).toBe(true);
    expect(occ({ status: "completed" }).isClosed()).toBe(true);
    expect(occ({ status: "open" }).isClosed()).toBe(false);
  });
});

describe("decideAdmission", () => {
  it("already pending/approved short-circuits", () => {
    expect(decideAdmission(occ(), "open", "pending", now)).toEqual({ kind: "already" });
    expect(decideAdmission(occ(), "open", "approved", now)).toEqual({ kind: "already" });
  });

  it("closed wins over full and policy", () => {
    expect(decideAdmission(occ({ status: "cancelled" }), "open", "none", now)).toEqual({
      kind: "closed",
    });
    expect(
      decideAdmission(
        occ({ endsAt: new Date("2026-12-06T10:00:00+03:30") }),
        "open",
        "none",
        now,
      ),
    ).toEqual({ kind: "closed" });
  });

  it("full wins over policy", () => {
    expect(decideAdmission(occ({ capacity: 10, seatsTaken: 10 }), "open", "none", now)).toEqual({
      kind: "full",
    });
  });

  it("policy drives join/request/invite", () => {
    expect(decideAdmission(occ(), "open", "none", now)).toEqual({ kind: "join" });
    expect(decideAdmission(occ(), "approval", "none", now)).toEqual({ kind: "request" });
    expect(decideAdmission(occ(), "invite_only", "none", now)).toEqual({ kind: "invite_required" });
  });
});

describe("tryReserveSeat", () => {
  it("consumes a seat on success", () => {
    expect(tryReserveSeat(occ({ capacity: 10, seatsTaken: 3 }), now)).toEqual({
      ok: true,
      seatsTaken: 4,
    });
  });

  it("rejects when full", () => {
    expect(tryReserveSeat(occ({ capacity: 10, seatsTaken: 10 }), now)).toEqual({
      ok: false,
      reason: "full",
    });
  });

  it("rejects when closed", () => {
    expect(tryReserveSeat(occ({ status: "cancelled" }), now)).toEqual({
      ok: false,
      reason: "closed",
    });
  });

  it("unlimited capacity never reports full", () => {
    expect(tryReserveSeat(occ({ capacity: null, seatsTaken: 1000 }), now)).toEqual({
      ok: true,
      seatsTaken: 1001,
    });
  });
});
