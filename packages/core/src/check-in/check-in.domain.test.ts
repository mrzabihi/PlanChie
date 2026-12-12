import { describe, it, expect } from "vitest";
import { Ticket, type TicketProps } from "./check-in.entity";
import { decideCheckIn } from "./check-in.domain";

const now = new Date("2026-12-06T20:00:00+03:30");

function ticket(overrides: Partial<TicketProps> = {}): Ticket {
  return Ticket.fromPersistence({
    id: "t1",
    occurrenceId: "o1",
    status: "issued",
    expiresAt: new Date("2026-12-06T23:00:00+03:30"),
    ...overrides,
  });
}

describe("Ticket entity", () => {
  it("recognizes voided / checked-in / expired", () => {
    expect(ticket({ status: "voided" }).isVoided()).toBe(true);
    expect(ticket({ status: "checked_in" }).isCheckedIn()).toBe(true);
    expect(ticket({ expiresAt: new Date("2026-12-06T19:00:00+03:30") }).isExpired(now)).toBe(true);
    expect(ticket({ expiresAt: new Date("2026-12-06T21:00:00+03:30") }).isExpired(now)).toBe(false);
    expect(ticket({ expiresAt: null }).isExpired(now)).toBe(false);
  });
});

describe("decideCheckIn", () => {
  it("allows a fresh issued ticket", () => {
    expect(decideCheckIn(ticket(), now)).toEqual({ kind: "allow" });
  });

  it("blocks double scan", () => {
    expect(decideCheckIn(ticket({ status: "checked_in" }), now)).toEqual({
      kind: "already_checked_in",
    });
  });

  it("blocks voided", () => {
    expect(decideCheckIn(ticket({ status: "voided" }), now)).toEqual({ kind: "voided" });
  });

  it("blocks expired", () => {
    expect(decideCheckIn(ticket({ expiresAt: new Date("2026-12-06T20:00:00+03:30") }), now)).toEqual({
      kind: "expired",
    });
  });

  it("voided wins over checked_in/expired", () => {
    expect(
      decideCheckIn(
        ticket({ status: "voided", expiresAt: new Date("2026-12-06T19:00:00+03:30") }),
        now,
      ),
    ).toEqual({ kind: "voided" });
  });
});
