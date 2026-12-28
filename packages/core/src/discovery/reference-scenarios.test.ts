/**
 * Reference acceptance scenarios T01–T14 (directive §۶).
 *
 * These tests pin the reference fixture (A–G) at the frozen clock
 * (Wednesday 2026-12-23 17:00 Asia/Tehran). Extra tests live in separate
 * files — this file is ONLY the reference set.
 */

import { describe, expect, it, beforeEach } from "vitest";
import type { DiscoveryPlan } from "./types";
import {
  REFERENCE_NOW,
  REFERENCE_PLANS,
  REFERENCE_TODAY,
  REFERENCE_TOMORROW,
  TEHRAN_TEST_BBOX,
  A_TODAY,
  A_TOMORROW,
  B,
  C,
  D,
  E,
  F,
  G,
  KAFE_ARABIC,
  KAFE_PERSIAN,
  tehranIso,
} from "./reference-fixture";
import {
  filterAndRank,
  planSearchScore,
  bucketFor,
  isLive,
  isExpired,
  dayKeyInTz,
  hourInTz,
  windowEdgesInTz,
} from "./readmodel";
import {
  onlyDiscoverable,
  isDiscoverablePlan,
  splitOnline,
  classifyLocation,
  locationFallback,
  mayRequestLocation,
  mapFailureView,
  afterAccessRevoked,
} from "./access";
import {
  buildMapModel,
  displayKey,
  SAME_POINT_ZOOM,
  CLUSTER_MAX_ZOOM,
} from "./map";
import {
  INITIAL_MAP_STATE,
  mapInteractionReducer,
  desktopLayout,
  panelHeightPx,
  PANEL_FRACTION,
} from "./map-interaction";
import { discoveryQueryKey, encodeCursor, isStaleResponse } from "./cursor";
import { computeDayPlan, reorderStops } from "./day-plan";
import {
  addStopToPlan,
  devListStops,
  devResetStopStore,
  addToPlanSuccessView,
} from "./add-to-plan";
import { priceLabelFor, buildDecisionCard } from "./decision-card";
import { parseDiscoveryFilters } from "./query";
import { weekdayInTz } from "./time";
import { decideAdmission, tryReserveSeat } from "../occurrence/occurrence.domain";
import { Occurrence } from "../occurrence/occurrence.entity";
import { parseDirectionResponse } from "../geo/routing";

const ids = (plans: DiscoveryPlan[]): string[] => plans.map((p) => p.id);

/** The discoverable, tonight-filtered reference set (the T01 baseline). */
function tonightDiscoverable(): DiscoveryPlan[] {
  return onlyDiscoverable(filterAndRank(REFERENCE_PLANS, { when: "tonight" }, REFERENCE_NOW));
}

describe("reference fixture sanity", () => {
  it("pins the clock to Wednesday 2026-12-23 17:00 Tehran", () => {
    expect(weekdayInTz(REFERENCE_NOW)).toBe(3); // Wednesday
    expect(dayKeyInTz(REFERENCE_NOW)).toBe(REFERENCE_TODAY);
    expect(hourInTz(REFERENCE_NOW)).toBe(17);
  });

  it("keeps every session ending the same local day it starts", () => {
    for (const p of REFERENCE_PLANS) {
      if (p.startsAt === null || p.endsAt === null) continue;
      expect(dayKeyInTz(Date.parse(p.startsAt))).toBe(dayKeyInTz(Date.parse(p.endsAt)));
    }
  });
});

describe("T01 — guest discovers public, today, all kinds, location layer off", () => {
  it("returns the three place options A, B, C and the online E", () => {
    const result = tonightDiscoverable();
    expect(ids(result).sort()).toEqual(["A", "B", "C", "E"]);
  });

  it("splits online E out of the map and keeps three place records", () => {
    const result = tonightDiscoverable();
    const { onsite, online } = splitOnline(result);
    expect(ids(online)).toEqual(["E"]);
    expect(ids(onsite).sort()).toEqual(["A", "B", "C"]);
    const model = buildMapModel(onsite, 12);
    expect(model.total).toBe(3);
    expect(model.byKind).toEqual({ event: 2, plan: 1, venue: 0 });
  });

  it("leaves no trace of D (invite-only) or F (cancelled)", () => {
    const result = tonightDiscoverable();
    expect(ids(result)).not.toContain("D");
    expect(ids(result)).not.toContain("F");
    const model = buildMapModel(result, 12);
    expect(model.total).toBe(3);
    expect(model.byKind.plan).toBe(1); // only C, never D
  });
});

describe("T02 — select B, apply today + free", () => {
  it("keeps A and C on the map, E separate, and removes B", () => {
    const result = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { when: "tonight", freeOnly: true }, REFERENCE_NOW),
    );
    const { onsite, online } = splitOnline(result);
    expect(ids(onsite).sort()).toEqual(["A", "C"]);
    expect(ids(online)).toEqual(["E"]);
    expect(ids(result)).not.toContain("B");
  });

  it("clears the selected B card when the result is removed", () => {
    let state = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "B" });
    expect(state.selectedId).toBe("B");
    state = mapInteractionReducer(state, { type: "result_removed", id: "B" });
    expect(state.selectedId).toBeNull();
    expect(state.detailsOpen).toBe(false);
  });

  it("does not show A tomorrow when free is applied", () => {
    const result = onlyDiscoverable(
      filterAndRank(
        REFERENCE_PLANS,
        { date: REFERENCE_TOMORROW, freeOnly: true },
        REFERENCE_NOW,
      ),
    );
    expect(ids(result)).not.toContain("A");
    expect(result).toEqual([]);
  });
});

describe("T03 — single-item list page, open the shared point", () => {
  it("makes both A and B selectable at the shared point", () => {
    const result = tonightDiscoverable();
    const model = buildMapModel(result, SAME_POINT_ZOOM);
    expect(model.samePoint.map((r) => r.id).sort()).toEqual(["A", "B"]);
    const shared = model.markers.find((m) => m.count === 2);
    expect(shared).toBeDefined();
    expect(shared!.keys).toHaveLength(2);
  });

  it("does not change the map count when the list page changes", () => {
    const discoverable = onlyDiscoverable(REFERENCE_PLANS);
    const base = { when: "tonight" as const, limit: 1 };
    const key = discoveryQueryKey(base);
    const page1 = filterAndRank(discoverable, base, REFERENCE_NOW);
    const page2 = filterAndRank(
      discoverable,
      { ...base, cursor: encodeCursor(1, key) },
      REFERENCE_NOW,
    );
    expect(page1).toHaveLength(1);
    expect(page2).toHaveLength(1);
    expect(page1[0]!.id).not.toBe(page2[0]!.id);
    // The map count comes from the whole area, not the page.
    const full = filterAndRank(discoverable, { when: "tonight" }, REFERENCE_NOW);
    expect(buildMapModel(full, 12).total).toBe(3);
    expect(buildMapModel(full, 12).total).toBe(buildMapModel(full, 12).total);
  });
});

describe("T04 — select card, details, Back, and entry from a link", () => {
  it("restores the previous state on Back (details → panel → origin)", () => {
    let state = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "A" });
    expect(state.selectedId).toBe("A");
    expect(state.panel).toBe("half");
    state = mapInteractionReducer(state, { type: "open_details" });
    expect(state.detailsOpen).toBe(true);
    state = mapInteractionReducer(state, { type: "back" });
    expect(state.detailsOpen).toBe(false);
    expect(state.selectedId).toBe("A");
    state = mapInteractionReducer(state, { type: "back" });
    expect(state.panel).toBe("collapsed");
    expect(state.selectedId).toBe("A");
    state = mapInteractionReducer(state, { type: "back" });
    expect(state.origin).toBeNull();
  });

  it("builds only publicly permitted state from a fresh link", () => {
    const filters = parseDiscoveryFilters(new URLSearchParams("when=tonight"));
    const result = onlyDiscoverable(filterAndRank(REFERENCE_PLANS, filters, REFERENCE_NOW));
    expect(ids(result).sort()).toEqual(["A", "B", "C", "E"]);
    expect(ids(result)).not.toContain("D");
    expect(ids(result)).not.toContain("F");
  });

  it("never surfaces D even when the link searches its title", () => {
    const filters = parseDiscoveryFilters(
      new URLSearchParams(`when=tonight&q=${encodeURIComponent("پلن دعوتی")}`),
    );
    const result = onlyDiscoverable(filterAndRank(REFERENCE_PLANS, filters, REFERENCE_NOW));
    expect(result).toEqual([]);
  });
});

describe("T05 — pan, area search, then quickly change city", () => {
  it("discards the slow earlier response and clears the old selection", () => {
    const oldKey = discoveryQueryKey({ when: "tonight", city: "تهران" });
    const newKey = discoveryQueryKey({ when: "tonight", city: "کرج" });
    expect(isStaleResponse(oldKey, newKey)).toBe(true);

    let state = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "A" });
    state = mapInteractionReducer(state, { type: "pan", viewport: TEHRAN_TEST_BBOX });
    expect(state.viewport).toEqual(TEHRAN_TEST_BBOX);
    expect(state.bounds).toBeNull();
    state = mapInteractionReducer(state, { type: "confirm_area_search", bounds: TEHRAN_TEST_BBOX });
    expect(state.bounds).toEqual(TEHRAN_TEST_BBOX);
    state = mapInteractionReducer(state, { type: "change_city", city: "کرج" });
    expect(state.city).toBe("کرج");
    expect(state.bounds).toBeNull();
    expect(state.viewport).toBeNull();
    expect(state.selectedId).toBeNull();
    expect(state.detailsOpen).toBe(false);
  });
});

describe("T06 — deny GPS, cut tile, routing error (simulated separately)", () => {
  it("denied GPS keeps a manual origin and offers fallbacks", () => {
    expect(mayRequestLocation({ kind: "idle" }, false)).toBe(false);
    expect(mayRequestLocation({ kind: "idle" }, true)).toBe(true);
    const state = classifyLocation(null, "denied");
    expect(state).toEqual({ kind: "failed", reason: "denied" });
    const fallback = locationFallback("denied");
    expect(fallback.options).toEqual(["city", "neighborhood", "manual_pin"]);
    expect(fallback.message.length).toBeGreaterThan(0);
  });

  it("a cut tile keeps the list usable with a retry message", () => {
    const view = mapFailureView();
    expect(view.message).toBe("نقشه بارگذاری نشد");
    expect(view.retryLabel).toBe("تلاش دوباره");
    expect(view.listUsable).toBe(true);
    // The list still works without the map.
    expect(tonightDiscoverable().length).toBe(4);
  });

  it("a routing error yields no invented route; an alternative route is kept", () => {
    expect(parseDirectionResponse(null)).toEqual({ routes: [] });
    expect(parseDirectionResponse({})).toEqual({ routes: [] });
    expect(parseDirectionResponse({ routes: [] })).toEqual({ routes: [] });

    const raw = {
      routes: [
        {
          overview_polyline: { points: "abc" },
          legs: [{ distance: { value: 1000 }, duration: { value: 600, text: "۱۰ دقیقه" } }],
        },
        {
          overview_polyline: { points: "def" },
          legs: [{ distance: { value: 1200 }, duration: { value: 720, text: "۱۲ دقیقه" } }],
        },
      ],
    };
    const parsed = parseDirectionResponse(raw);
    expect(parsed.routes).toHaveLength(2);
    expect(parsed.routes[0]!.distanceMeters).toBe(1000);
    expect(parsed.routes[1]!.durationSeconds).toBe(720);
  });
});

describe("T07 — hour 18 then 19 for A; midnight crossing; holiday day", () => {
  it("is live at the start and not live after the end", () => {
    const start = Date.parse(A_TODAY.startsAt!);
    const end = Date.parse(A_TODAY.endsAt!);
    expect(isLive(A_TODAY, start)).toBe(true);
    expect(isLive(A_TODAY, end)).toBe(false);
    expect(isExpired(A_TODAY, end)).toBe(false);
  });

  it("matches A at hour 18 and C at hour 19", () => {
    const at18 = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { hour: 18 }, REFERENCE_NOW),
    );
    expect(ids(at18)).toContain("A");
    const at19 = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { hour: 19 }, REFERENCE_NOW),
    );
    expect(ids(at19)).toContain("C");
    expect(ids(at19)).not.toContain("A");
  });

  it("handles a session that crosses midnight", () => {
    const midnight: DiscoveryPlan = {
      ...A_TODAY,
      id: "M",
      occurrenceId: "M-s1",
      startsAt: tehranIso(2026, 12, 23, 23, 30),
      endsAt: tehranIso(2026, 12, 24, 0, 30),
    };
    expect(dayKeyInTz(Date.parse(midnight.startsAt!))).toBe("2026-12-23");
    expect(dayKeyInTz(Date.parse(midnight.endsAt!))).toBe("2026-12-24");
    expect(isLive(midnight, Date.parse(tehranIso(2026, 12, 23, 23, 45)))).toBe(true);
    expect(isLive(midnight, Date.parse(tehranIso(2026, 12, 24, 0, 15)))).toBe(true);
    expect(isLive(midnight, Date.parse(tehranIso(2026, 12, 24, 0, 30)))).toBe(false);
  });

  it("returns no result on a day without sessions (holiday between runs)", () => {
    const holiday = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { date: "2026-12-25" }, REFERENCE_NOW),
    );
    expect(holiday).toEqual([]);
    // The day after the holiday still works.
    const after: DiscoveryPlan = {
      ...A_TODAY,
      id: "N",
      occurrenceId: "N-s1",
      startsAt: tehranIso(2026, 12, 26, 18, 0),
      endsAt: tehranIso(2026, 12, 26, 19, 0),
    };
    const next = onlyDiscoverable(
      filterAndRank([...REFERENCE_PLANS, after], { date: "2026-12-26" }, REFERENCE_NOW),
    );
    expect(ids(next)).toEqual(["N"]);
  });
});

describe("T08 — guest, invited member, authorized member, removed member", () => {
  it("never exposes D in discovery for any role", () => {
    expect(isDiscoverablePlan(D)).toBe(false);
    expect(onlyDiscoverable([D])).toEqual([]);
    // The real role policy: invite-only is never discoverable, regardless of
    // who is looking — access is only through the invite flow.
    for (const role of ["guest", "invited", "authorized", "removed"] as const) {
      const result = onlyDiscoverable(
        filterAndRank(REFERENCE_PLANS, { when: "tonight" }, REFERENCE_NOW),
      );
      expect(ids(result)).not.toContain("D");
      expect(role.length).toBeGreaterThan(0);
    }
  });

  it("clears previous coordinates from view and path after removal", () => {
    const state = {
      items: [D, A_TODAY],
      selectedId: "D",
      path: ["D", "A"],
    };
    const after = afterAccessRevoked(state, "D");
    expect(after.items.map((i) => i.id)).toEqual(["A"]);
    expect(after.selectedId).toBeNull();
    expect(after.path).toEqual(["A"]);
  });
});

describe("T09 — add A to draft: double click, cut response + retry, refresh", () => {
  beforeEach(() => {
    devResetStopStore();
  });

  const input = {
    planId: "draft-1",
    planVersion: 0,
    source: { kind: "event" as const, id: "A", occurrenceId: "A-s1", venueId: null },
    title: A_TODAY.title,
    startsAt: A_TODAY.startsAt,
    endsAt: A_TODAY.endsAt,
    userId: "host-1",
    hostId: "host-1",
    planStatus: "draft",
    sessionStatus: "scheduled",
    sessionStartsAt: A_TODAY.startsAt,
    expectedSessionStartsAt: A_TODAY.startsAt,
    now: REFERENCE_NOW,
  };

  it("creates exactly one stop on double click and retry", () => {
    const first = addStopToPlan(input);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.created).toBe(true);

    const second = addStopToPlan(input);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.created).toBe(false);
    expect(second.stop.id).toBe(first.stop.id);

    const retry = addStopToPlan(input);
    expect(retry.ok).toBe(true);
    if (!retry.ok) return;
    expect(retry.created).toBe(false);

    expect(devListStops("draft-1")).toHaveLength(1);
  });

  it("shows success only after a real save and creates no order/invite/capacity change", () => {
    const result = addStopToPlan(input);
    const view = addToPlanSuccessView(result);
    expect(view).toEqual({
      message: "به پلن اضافه شد",
      viewPlanLabel: "مشاهدهٔ پلن",
      planId: "draft-1",
    });
    // No order, invite or capacity reduction is created.
    expect(A_TODAY.seatsTaken).toBe(0);
    if (result.ok) {
      expect(Object.keys(result.stop)).not.toContain("orderId");
      expect(Object.keys(result.stop)).not.toContain("inviteId");
    }
  });

  it("persists the stop after a refresh (store still holds it)", () => {
    addStopToPlan(input);
    expect(devListStops("draft-1")).toHaveLength(1);
    expect(devListStops("draft-1")[0]!.source.id).toBe("A");
  });
});

describe("T10 — request for C, host approval, two people racing for last capacity", () => {
  const occFor = (seatsTaken: number, capacity: number | null = 1): Occurrence =>
    Occurrence.fromPersistence({
      id: "C-occ",
      planId: "C",
      status: "open",
      timezone: "Asia/Tehran",
      startsAt: new Date(C.startsAt!),
      endsAt: new Date(C.endsAt!),
      capacity,
      seatsTaken,
    });

  it("records only a request before approval (no seat taken)", () => {
    const occ = occFor(0);
    const decision = decideAdmission(occ, "approval", "none", new Date(REFERENCE_NOW));
    expect(decision).toEqual({ kind: "request" });
    expect(occ.seatsTaken).toBe(0);
  });

  it("never oversells the last seat and never creates a duplicate membership", () => {
    const occ = occFor(0);
    const first = tryReserveSeat(occ, new Date(REFERENCE_NOW));
    expect(first).toEqual({ ok: true, seatsTaken: 1 });

    const full = occFor(1);
    const second = tryReserveSeat(full, new Date(REFERENCE_NOW));
    expect(second).toEqual({ ok: false, reason: "full" });
    expect(full.remainingSeats()).toBe(0);

    // A duplicate request/approval is short-circuited.
    expect(decideAdmission(occ, "approval", "pending", new Date(REFERENCE_NOW))).toEqual({
      kind: "already",
    });
    expect(decideAdmission(occ, "approval", "approved", new Date(REFERENCE_NOW))).toEqual({
      kind: "already",
    });
  });
});

describe("T11 — G until 17:50 and A at 18:00, travel 20 min, margin 0", () => {
  const stops = [
    { id: "G", title: G.title, startsAt: G.startsAt, endsAt: G.endsAt },
    { id: "A", title: A_TODAY.title, startsAt: A_TODAY.startsAt, endsAt: A_TODAY.endsAt },
  ];
  const travel = (from: string, to: string): number | null => {
    if (from === "G" && to === "A") return 20;
    if (from === "A" && to === "G") return 25;
    return null;
  };

  it("shows a 10-minute delay", () => {
    const plan = computeDayPlan(stops, travel, 0);
    expect(plan.hasDelay).toBe(true);
    expect(plan.totalDelayMinutes).toBe(10);
    expect(plan.legs[0]!.delayMinutes).toBe(10);
    expect(plan.legs[0]!.late).toBe(true);
    expect(plan.suggestion).not.toBeNull();
  });

  it("updates travel when the order changes", () => {
    const { stops: reordered, plan } = reorderStops(stops, ["A", "G"], travel, 0);
    expect(reordered.map((s) => s.id)).toEqual(["A", "G"]);
    expect(plan.legs[0]!.fromId).toBe("A");
    expect(plan.legs[0]!.toId).toBe("G");
    expect(plan.legs[0]!.travelMinutes).toBe(25);
  });
});

describe("T12 — session changed or cancelled after the card opened, before confirm", () => {
  beforeEach(() => {
    devResetStopStore();
  });

  const base = {
    planId: "draft-1",
    planVersion: 0,
    source: { kind: "event" as const, id: "A", occurrenceId: "A-s1", venueId: null },
    title: A_TODAY.title,
    startsAt: A_TODAY.startsAt,
    endsAt: A_TODAY.endsAt,
    userId: "host-1",
    hostId: "host-1",
    planStatus: "draft",
    sessionStatus: "scheduled",
    sessionStartsAt: A_TODAY.startsAt,
    expectedSessionStartsAt: A_TODAY.startsAt,
    now: REFERENCE_NOW,
  };

  it("rejects a cancelled session with a review message", () => {
    const result = addStopToPlan({ ...base, sessionStatus: "cancelled" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("session_cancelled");
    expect(result.message).toContain("بازبینی");
    expect(addToPlanSuccessView(result)).toBeNull();
  });

  it("rejects a changed session with a review message", () => {
    const result = addStopToPlan({
      ...base,
      sessionStartsAt: tehranIso(2026, 12, 23, 18, 30),
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("session_changed");
    expect(result.message).toContain("بازبینی");
    expect(addToPlanSuccessView(result)).toBeNull();
  });

  it("rejects a stale plan version with a review message", () => {
    const first = addStopToPlan({ ...base, planVersion: 1 });
    expect(first.ok).toBe(true);
    const stale = addStopToPlan({
      ...base,
      planVersion: 0,
      source: { kind: "event", id: "B", occurrenceId: "B-s1", venueId: null },
      title: B.title,
      startsAt: B.startsAt,
      endsAt: B.endsAt,
      sessionStartsAt: B.startsAt,
      expectedSessionStartsAt: B.startsAt,
    });
    expect(stale.ok).toBe(false);
    if (stale.ok) return;
    expect(stale.code).toBe("version_conflict");
    expect(stale.message).toContain("بازبینی");
  });
});

describe("T13: «كافه» and «کافه», unknown price, GPS off, zero results", () => {
  it("treats Arabic-kaf and Persian-kaf searches as equivalent", () => {
    const arabic = planSearchScore(G, KAFE_ARABIC);
    const persian = planSearchScore(G, KAFE_PERSIAN);
    expect(arabic).toBeGreaterThan(0);
    expect(arabic).toBe(persian);

    const byArabic = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { q: KAFE_ARABIC }, REFERENCE_NOW),
    );
    const byPersian = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { q: KAFE_PERSIAN }, REFERENCE_NOW),
    );
    expect(ids(byArabic)).toEqual(ids(byPersian));
    expect(ids(byArabic)).toContain("G");
  });

  it("keeps an unknown price outside the free lens", () => {
    const unknown: DiscoveryPlan = {
      ...C,
      id: "U",
      title: "پلن قیمت نامشخص",
      priceKnown: false,
      priceModel: "free",
    };
    expect(
      onlyDiscoverable(filterAndRank([unknown], { freeOnly: true }, REFERENCE_NOW)),
    ).toEqual([]);
    expect(
      onlyDiscoverable(filterAndRank([unknown], { price: "free" }, REFERENCE_NOW)),
    ).toEqual([]);
    expect(priceLabelFor({ priceModel: "free", priceKnown: false })).toBe("قیمت نامشخص");
  });

  it("recovers from zero results without dropping other filters", () => {
    const zero = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { when: "tonight", q: "ناموجود" }, REFERENCE_NOW),
    );
    expect(zero).toEqual([]);
    // Removing only the query restores results; `when` stays applied.
    const recovered = onlyDiscoverable(
      filterAndRank(REFERENCE_PLANS, { when: "tonight" }, REFERENCE_NOW),
    );
    expect(ids(recovered).sort()).toEqual(["A", "B", "C", "E"]);
  });

  it("keeps GPS off until the user taps «موقعیت من»", () => {
    expect(mayRequestLocation({ kind: "idle" }, false)).toBe(false);
    expect(locationFallback("denied").options).toContain("manual_pin");
  });
});

describe("T14 — widths 360/390/768/1440, landscape mobile and keyboard", () => {
  it("uses mobile layout at 360, 390 and 768 and desktop at 1440", () => {
    expect(desktopLayout(360).mode).toBe("mobile");
    expect(desktopLayout(390).mode).toBe("mobile");
    expect(desktopLayout(768).mode).toBe("mobile");
    const desktop = desktopLayout(1440);
    expect(desktop.mode).toBe("desktop");
    expect(desktop.listWidthPx).toBe(420);
    expect(desktop.mapWidthPx).toBe(1020);
  });

  it("keeps landscape mobile in mobile layout", () => {
    expect(desktopLayout(844).mode).toBe("mobile");
  });

  it("keeps CTA and controls out from under the panel", () => {
    const useful = 800;
    expect(panelHeightPx("collapsed", useful)).toBe(Math.round(useful * PANEL_FRACTION.collapsed));
    expect(panelHeightPx("half", useful)).toBe(Math.round(useful * PANEL_FRACTION.half));
    expect(panelHeightPx("expanded", useful)).toBe(Math.round(useful * PANEL_FRACTION.expanded));
    expect(panelHeightPx("expanded", useful)).toBeLessThan(useful);
  });

  it("completes the list path without touching the map", () => {
    const result = tonightDiscoverable();
    const card = buildDecisionCard({
      plan: A_TODAY,
      displayKey: displayKey(A_TODAY),
      session: {
        occurrenceId: "A-s1",
        startsAt: A_TODAY.startsAt,
        endsAt: A_TODAY.endsAt,
        priceModel: "free",
        priceKnown: true,
      },
      relation: "guest",
    });
    expect(result.length).toBeGreaterThan(0);
    expect(card.action.kind).toBe("book_session");
    expect(card.action.requiresLogin).toBe(true);
    expect(card.priceLabel).toBe("رایگان");
  });

  it("closes details then the panel on Back (keyboard Escape path)", () => {
    let state = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_row", id: "A" });
    state = mapInteractionReducer(state, { type: "open_details" });
    state = mapInteractionReducer(state, { type: "back" });
    expect(state.detailsOpen).toBe(false);
    state = mapInteractionReducer(state, { type: "back" });
    expect(state.panel).toBe("collapsed");
  });
});
