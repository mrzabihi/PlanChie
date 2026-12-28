/**
 * D04/D07 — discovery analytics sink (directive §۵).
 *
 * Separate from the frozen T01–T14 reference set: these are the wiring tests
 * for the single in-memory sink that the web routes write to.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  devDiscoveryEventSummary,
  devListDiscoveryEvents,
  devRecordConfirmedDiscoverySuccess,
  devRecordDiscoveryEvent,
  devResetDiscoveryEvents,
} from "./analytics-store";

describe("D04/D07 — discovery analytics sink", () => {
  beforeEach(() => {
    devResetDiscoveryEvents();
  });

  it("records an allowlisted non-success event with its origin and kind", () => {
    expect(
      devRecordDiscoveryEvent({
        name: "detail_opened",
        payload: { origin: "/discover", kind: "event" },
      }),
    ).toBe(true);
    const events = devListDiscoveryEvents();
    expect(events).toHaveLength(1);
    expect(events[0]?.name).toBe("detail_opened");
    expect(events[0]?.payload).toEqual({ origin: "/discover", kind: "event" });
  });

  it("rejects an unknown event name", () => {
    expect(devRecordDiscoveryEvent({ name: "not_an_event" })).toBe(false);
    expect(devListDiscoveryEvents()).toHaveLength(0);
  });

  it("rejects any event carrying a forbidden field (contact, raw query, precise location, private id)", () => {
    for (const key of ["q", "phone", "email", "lat", "lng", "address", "userId", "planId", "token"]) {
      expect(
        devRecordDiscoveryEvent({ name: "filter_applied", payload: { [key]: "x" } }),
      ).toBe(false);
    }
    expect(devListDiscoveryEvents()).toHaveLength(0);
  });

  it("drops unknown payload keys but keeps the allowlisted ones", () => {
    expect(
      devRecordDiscoveryEvent({
        name: "filter_applied",
        payload: { origin: "/discover", filterKeys: ["world", "date"], extra: "ignored" },
      }),
    ).toBe(true);
    expect(devListDiscoveryEvents()[0]?.payload).toEqual({
      origin: "/discover",
      filterKeys: ["world", "date"],
    });
  });

  it("refuses success events from the client-facing ingest path", () => {
    for (const name of ["plan_stop_added", "join_requested", "booking_confirmed"]) {
      expect(devRecordDiscoveryEvent({ name, payload: { origin: "/discover" } })).toBe(false);
    }
    expect(devListDiscoveryEvents()).toHaveLength(0);
  });

  it("records a success event only when the server confirmed it", () => {
    expect(
      devRecordConfirmedDiscoverySuccess("plan_stop_added", false, { origin: "/discover" }, "k1"),
    ).toBe(false);
    expect(
      devRecordConfirmedDiscoverySuccess("plan_stop_added", true, { origin: "/discover" }, "k1"),
    ).toBe(true);
    expect(devListDiscoveryEvents()).toHaveLength(1);
  });

  it("a retry with the same dedup key is not counted twice", () => {
    expect(
      devRecordConfirmedDiscoverySuccess("join_requested", true, { origin: "/discover" }, "same"),
    ).toBe(true);
    expect(
      devRecordConfirmedDiscoverySuccess("join_requested", true, { origin: "/discover" }, "same"),
    ).toBe(false);
    expect(devListDiscoveryEvents()).toHaveLength(1);
  });

  it("never stores the raw dedup key (it may carry a private id)", () => {
    devRecordConfirmedDiscoverySuccess(
      "booking_confirmed",
      true,
      { origin: "/discover" },
      "booking_confirmed:ticket-secret-id",
    );
    const stored = devListDiscoveryEvents()[0]?.dedupKey ?? "";
    expect(stored).not.toContain("ticket-secret-id");
    expect(stored).toMatch(/^[0-9a-f]{8}$/);
  });

  it("summarises counts by event, origin and kind without raw payloads", () => {
    devRecordDiscoveryEvent({ name: "discovery_view", payload: { origin: "/discover" } });
    devRecordDiscoveryEvent({ name: "discovery_view", payload: { origin: "/map" } });
    devRecordDiscoveryEvent({ name: "detail_opened", payload: { origin: "/discover", kind: "event" } });
    const summary = devDiscoveryEventSummary();
    expect(summary.total).toBe(3);
    expect(summary.events).toEqual([
      { name: "discovery_view", count: 2 },
      { name: "detail_opened", count: 1 },
    ]);
    expect(summary.byOrigin).toEqual([
      { origin: "/discover", count: 2 },
      { origin: "/map", count: 1 },
    ]);
    expect(summary.byKind).toEqual([
      { kind: "unknown", count: 2 },
      { kind: "event", count: 1 },
    ]);
  });
});
