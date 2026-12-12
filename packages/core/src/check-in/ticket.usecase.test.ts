import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  admitByCredential,
  getTicketForOwner,
  issueTicket,
  listMyTickets,
  voidTicket,
} from "./ticket.usecase";
import { buildTicketCredential, parseTicketCredential } from "./credential";
import { devResetTickets } from "./dev-store";
import { devCreatePlan } from "../plan/dev-store";

/**
 * Admission ticket + scanner (CIMO phase 4).
 *
 * Covers the three rules the directive separates:
 *   • a ticket is issued ONLY to an eligible participant of a published plan;
 *   • the credential is opaque (no PII) and HMAC-verified before any lookup;
 *   • admission is server-authoritative, host-scoped, and de-duplicated.
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";
const GUEST = "00000000-0000-4000-8000-0000000000bb";
const OTHER_HOST = "00000000-0000-4000-8000-0000000000cc";
const ADMIN = "00000000-0000-4000-8000-0000000000dd";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetTickets();
  const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
  delete g.__planchieDevPlanStore;
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

function seedPlan(overrides: Record<string, unknown> = {}) {
  return devCreatePlan({
    hostId: HOST,
    title: "پلن تست",
    description: "توضیح",
    world: "موسیقی",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "published",
    capacity: 10,
    ...overrides,
  });
}

describe("credential", () => {
  it("round-trips a signed credential and rejects tampering", () => {
    const cred = buildTicketCredential("ticket-123");
    expect(cred.startsWith("PC1.ticket-123.")).toBe(true);
    expect(parseTicketCredential(cred)).toEqual({ ok: true, ticketId: "ticket-123" });

    // A flipped signature byte must fail.
    const tampered = cred.slice(0, -1) + (cred.endsWith("A") ? "B" : "A");
    expect(parseTicketCredential(tampered).ok).toBe(false);

    // A different ticket id with the same signature must fail.
    const parts = cred.split(".");
    expect(parseTicketCredential(`PC1.other.${parts[2]}`).ok).toBe(false);
  });

  it("rejects malformed input", () => {
    expect(parseTicketCredential("").ok).toBe(false);
    expect(parseTicketCredential("hello").ok).toBe(false);
    expect(parseTicketCredential("PC2.a.b").ok).toBe(false);
    expect(parseTicketCredential("PC1.a").ok).toBe(false);
  });

  it("carries no PII — only the opaque id and a signature", () => {
    const cred = buildTicketCredential("ticket-abc");
    // No phone, national id, email, or price-like digits beyond the id.
    expect(cred).not.toMatch(/@/);
    expect(cred).not.toMatch(/09\d{9}/);
    expect(cred.split(".")).toHaveLength(3);
  });
});

describe("issueTicket", () => {
  it("issues a ticket to the host of a published plan", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: HOST });
    expect(t.id).toBeTruthy();
    expect(t.planId).toBe(plan.id);
    expect(t.status).toBe("issued");
    expect(t.credential.startsWith("PC1.")).toBe(true);
  });

  it("is idempotent — one ticket per membership", async () => {
    const plan = seedPlan();
    const a = await issueTicket({ planId: plan.id, userId: HOST });
    const b = await issueTicket({ planId: plan.id, userId: HOST });
    expect(b.id).toBe(a.id);
    expect(b.credential).toBe(a.credential);
  });

  it("refuses a draft plan", async () => {
    const plan = seedPlan({ status: "draft" });
    await expect(issueTicket({ planId: plan.id, userId: HOST })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("refuses a user with no eligible membership", async () => {
    // A paid, approval-gated plan: a random guest is not eligible in dev.
    const plan = seedPlan({ priceModel: "paid", joinPolicy: "approval" });
    await expect(issueTicket({ planId: plan.id, userId: GUEST })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("issues to a guest on a free, open plan", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: GUEST });
    expect(t.status).toBe("issued");
  });
});

describe("getTicketForOwner / listMyTickets", () => {
  it("returns the credential only to the owner", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: HOST });

    const mine = await getTicketForOwner(t.id, HOST);
    expect(mine?.credential).toBe(t.credential);

    const theirs = await getTicketForOwner(t.id, GUEST);
    expect(theirs).toBeNull();
  });

  it("lists only the caller's tickets, without credentials", async () => {
    const plan = seedPlan();
    await issueTicket({ planId: plan.id, userId: HOST });

    const mine = await listMyTickets(HOST);
    expect(mine).toHaveLength(1);
    expect(mine[0]).not.toHaveProperty("credential");

    expect(await listMyTickets(GUEST)).toHaveLength(0);
  });
});

describe("admitByCredential", () => {
  it("admits a valid ticket once, then reports already_checked_in", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: GUEST });

    const first = await admitByCredential({
      credential: t.credential,
      scannerUserId: HOST,
      scannerRole: "host",
    });
    expect(first.kind).toBe("admitted");

    const second = await admitByCredential({
      credential: t.credential,
      scannerUserId: HOST,
      scannerRole: "host",
    });
    expect(second.kind).toBe("already_checked_in");
  });

  it("rejects a forged credential before any lookup", async () => {
    const res = await admitByCredential({
      credential: "PC1.deadbeef.badsignature",
      scannerUserId: HOST,
      scannerRole: "host",
    });
    expect(res.kind).toBe("bad_credential");
  });

  it("rejects an unknown but well-signed ticket id", async () => {
    const res = await admitByCredential({
      credential: buildTicketCredential("no-such-ticket"),
      scannerUserId: HOST,
      scannerRole: "host",
    });
    expect(res.kind).toBe("not_found");
  });

  it("forbids a host from scanning another host's ticket", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: GUEST });

    const res = await admitByCredential({
      credential: t.credential,
      scannerUserId: OTHER_HOST,
      scannerRole: "host",
    });
    expect(res.kind).toBe("forbidden");
  });

  it("lets platform staff (admin) scan any plan's ticket", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: GUEST });

    const res = await admitByCredential({
      credential: t.credential,
      scannerUserId: ADMIN,
      scannerRole: "admin",
    });
    expect(res.kind).toBe("admitted");
  });

  it("rejects a voided ticket", async () => {
    const plan = seedPlan();
    const t = await issueTicket({ planId: plan.id, userId: GUEST });
    await voidTicket(t.id);

    const res = await admitByCredential({
      credential: t.credential,
      scannerUserId: HOST,
      scannerRole: "host",
    });
    expect(res.kind).toBe("voided");
  });

  it("rejects an expired ticket", async () => {
    // A plan that ended in the past → the ticket's expiry is in the past.
    const plan = seedPlan({
      startsAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
      endsAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    });
    const t = await issueTicket({ planId: plan.id, userId: GUEST });

    const res = await admitByCredential({
      credential: t.credential,
      scannerUserId: HOST,
      scannerRole: "host",
    });
    expect(res.kind).toBe("expired");
  });
});
