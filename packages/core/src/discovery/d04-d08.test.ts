import { describe, expect, it, beforeEach } from "vitest";
import type { DiscoveryPlan } from "./types";
import {
  buildMapModel,
  clusterLabel,
  displayKey,
  inBbox,
  shouldOfferAreaSearch,
  boundsAfterCityChange,
  toMapRecords,
  CLUSTER_MAX_ZOOM,
  SAME_POINT_ZOOM,
} from "./map";
import {
  afterAccessRevoked,
  classifyLocation,
  confidentialLocationView,
  isDiscoverablePlan,
  locationFallback,
  mapFailureView,
  mayRequestLocation,
  onlyDiscoverable,
  splitOnline,
} from "./access";
import {
  afterLogin,
  buildDecisionCard,
  capacityStatusFor,
  decisionAction,
  priceLabelFor,
  waitlistSupported,
} from "./decision-card";
import {
  addStopToPlan,
  addToPlanSuccessView,
  conflictSummary,
  devListStops,
  devResetStopStore,
  minimalDraftFor,
  stopKey,
} from "./add-to-plan";
import {
  INITIAL_MAP_STATE,
  desktopLayout,
  mapInteractionReducer,
  panelAfterDrag,
  panelHeightPx,
  shouldIgnoreCameraSelection,
  type MapInteractionState,
} from "./map-interaction";
import {
  createEventRecorder,
  isSuccessEvent,
  recordConfirmedSuccess,
  sanitizeEvent,
} from "./analytics";

function plan(over: Partial<DiscoveryPlan> = {}): DiscoveryPlan {
  return {
    id: "p1",
    title: "پلن نمونه",
    summary: null,
    world: "social",
    deliveryMode: "onsite",
    priceModel: "free",
    capacity: 10,
    seatsTaken: 2,
    startsAt: "2026-12-23T14:30:00.000Z",
    endsAt: "2026-12-23T15:30:00.000Z",
    venue: { venueName: "کافه", addressBand: "ونک", city: "تهران", lat: 35.7, lng: 51.4 },
    live: false,
    demo: true,
    source: "test",
    checkedAt: "2026-12-23T13:00:00.000Z",
    confidence: 0.5,
    artChoice: null,
    kind: "plan",
    occurrenceId: null,
    priceUnit: null,
    status: "published",
    joinPolicy: "open",
    priceKnown: true,
    ...over,
  };
}

describe("D05 map density and display keys", () => {
  it("displayKey is kind + id + place", () => {
    const a = plan({ id: "e1", kind: "event" });
    expect(displayKey(a)).toBe("event:e1:35.70000,51.40000");
  });

  it("two sessions at one place collapse to one record with a session selector", () => {
    const a = plan({ id: "e1", kind: "event", occurrenceId: "o1" });
    const b = plan({ id: "e1", kind: "event", occurrenceId: "o2" });
    const records = toMapRecords([a, b]);
    expect(records).toHaveLength(1);
    expect(records[0]!.sessions).toHaveLength(2);
    expect(records[0]!.hasSessionSelector).toBe(true);
  });

  it("one event at two places yields two records (two options in the area)", () => {
    const a = plan({ id: "e1", kind: "event", venue: { venueName: "A", addressBand: null, city: "تهران", lat: 35.7, lng: 51.4 } });
    const b = plan({ id: "e1", kind: "event", venue: { venueName: "B", addressBand: null, city: "تهران", lat: 35.71, lng: 51.41 } });
    expect(toMapRecords([a, b])).toHaveLength(2);
  });

  it("records without coordinates are dropped from the map", () => {
    const online = plan({ id: "e2", deliveryMode: "online", venue: { venueName: null, addressBand: null, city: null, lat: null, lng: null } });
    expect(toMapRecords([online])).toHaveLength(0);
  });

  it("clusters per kind — an auxiliary place is never counted inside event counts", () => {
    const events = [
      plan({ id: "e1", kind: "event", venue: { venueName: null, addressBand: null, city: "تهران", lat: 35.7, lng: 51.4 } }),
      plan({ id: "e2", kind: "event", venue: { venueName: null, addressBand: null, city: "تهران", lat: 35.7001, lng: 51.4001 } }),
    ];
    const venue = plan({ id: "v1", kind: "venue", venue: { venueName: null, addressBand: null, city: "تهران", lat: 35.7002, lng: 51.4002 } });
    const model = buildMapModel([...events, venue], 10);
    expect(model.byKind).toEqual({ event: 2, plan: 0, venue: 1 });
    const eventCluster = model.clusters.find((c) => c.kind === "event");
    expect(eventCluster?.count).toBe(2);
    expect(eventCluster?.keys).toHaveLength(2);
    expect(clusterLabel(eventCluster!)).toBe("2 گزینه در این محدوده");
  });

  it("cluster count is independent of list pagination (counts unique records)", () => {
    const rows = [
      plan({ id: "e1", kind: "event", occurrenceId: "o1" }),
      plan({ id: "e1", kind: "event", occurrenceId: "o2" }),
      plan({ id: "e2", kind: "event" }),
    ];
    const model = buildMapModel(rows, 10);
    expect(model.total).toBe(2);
    expect(model.byKind.event).toBe(2);
  });

  it("at the last zoom coincident records reach the same-point list", () => {
    const a = plan({ id: "e1", kind: "event" });
    const b = plan({ id: "e2", kind: "event" });
    const model = buildMapModel([a, b], SAME_POINT_ZOOM);
    expect(model.samePoint).toHaveLength(2);
    const marker = model.markers.find((m) => m.count === 2);
    expect(marker?.label).toBe("2 گزینه در این محدوده");
  });

  it("at/above CLUSTER_MAX_ZOOM records are individual markers", () => {
    const a = plan({ id: "e1", kind: "event", venue: { venueName: null, addressBand: null, city: "تهران", lat: 35.7, lng: 51.4 } });
    const b = plan({ id: "e2", kind: "event", venue: { venueName: null, addressBand: null, city: "تهران", lat: 35.75, lng: 51.45 } });
    const model = buildMapModel([a, b], CLUSTER_MAX_ZOOM);
    expect(model.clusters).toHaveLength(0);
    expect(model.markers).toHaveLength(2);
  });

  it("inBbox is inclusive on all edges", () => {
    expect(inBbox(35.7, 51.4, [51.3, 35.6, 51.5, 35.8])).toBe(true);
    expect(inBbox(35.9, 51.4, [51.3, 35.6, 51.5, 35.8])).toBe(false);
  });

  it("area search is offered after a manual pan until confirmed", () => {
    const confirmed: [number, number, number, number] = [51.3, 35.6, 51.5, 35.8];
    expect(shouldOfferAreaSearch(confirmed, confirmed)).toBe(false);
    expect(shouldOfferAreaSearch([51.31, 35.6, 51.5, 35.8], confirmed)).toBe(true);
    expect(shouldOfferAreaSearch(null, confirmed)).toBe(false);
  });

  it("changing city clears the old bounds", () => {
    const b: [number, number, number, number] = [51.3, 35.6, 51.5, 35.8];
    expect(boundsAfterCityChange("شیراز", "تهران", b)).toBeNull();
    expect(boundsAfterCityChange("تهران", "تهران", b)).toEqual(b);
  });
});

describe("D06 trust and access", () => {
  it("location is requested only after the user taps «موقعیت من»", () => {
    expect(mayRequestLocation({ kind: "idle" }, false)).toBe(false);
    expect(mayRequestLocation({ kind: "idle" }, true)).toBe(true);
    expect(mayRequestLocation({ kind: "granted", lat: 35.7, lng: 51.4, accuracyM: 10 }, true)).toBe(false);
  });

  it("denial, timeout and poor accuracy all fall back to city/neighbourhood/manual pin", () => {
    expect(classifyLocation(null, "denied")).toEqual({ kind: "failed", reason: "denied" });
    expect(classifyLocation(null, "timeout")).toEqual({ kind: "failed", reason: "timeout" });
    expect(classifyLocation({ lat: 35.7, lng: 51.4, accuracyM: 2000 }, null)).toEqual({
      kind: "failed",
      reason: "poor_accuracy",
    });
    for (const reason of ["denied", "timeout", "poor_accuracy", "unsupported"] as const) {
      expect(locationFallback(reason).options).toEqual(["city", "neighborhood", "manual_pin"]);
    }
  });

  it("a good fix is granted", () => {
    expect(classifyLocation({ lat: 35.7, lng: 51.4, accuracyM: 20 }, null)).toEqual({
      kind: "granted",
      lat: 35.7,
      lng: 51.4,
      accuracyM: 20,
    });
  });

  it("online results are split into their own section with an independent count", () => {
    const onsite = plan({ id: "a" });
    const online = plan({ id: "b", deliveryMode: "online" });
    const split = splitOnline([onsite, online]);
    expect(split.onsite.map((p) => p.id)).toEqual(["a"]);
    expect(split.online.map((p) => p.id)).toEqual(["b"]);
  });

  it("an invite-only plan is never discoverable", () => {
    expect(isDiscoverablePlan(plan({ joinPolicy: "invite_only" }))).toBe(false);
    expect(isDiscoverablePlan(plan({ status: "cancelled" }))).toBe(false);
    expect(isDiscoverablePlan(plan({ joinPolicy: "open" }))).toBe(true);
    expect(onlyDiscoverable([plan({ id: "x", joinPolicy: "invite_only" }), plan({ id: "y" })])).toHaveLength(1);
  });

  it("a confidential location shows only permitted bounds plus a reveal note", () => {
    const now = Date.parse("2026-12-23T13:30:00.000Z");
    const before = confidentialLocationView({
      lat: 35.7,
      lng: 51.4,
      revealAt: "2026-12-23T15:00:00.000Z",
      startsAt: "2026-12-23T14:30:00.000Z",
      now,
    });
    expect(before.bounds?.radiusM).toBe(1500);
    expect(before.revealNote).toContain("نمایش داده می‌شود");
    const after = confidentialLocationView({
      lat: 35.7,
      lng: 51.4,
      revealAt: "2026-12-23T12:00:00.000Z",
      startsAt: null,
      now,
    });
    expect(after.bounds?.radiusM).toBe(0);
  });

  it("revoking access clears the previous data and path immediately", () => {
    const state = {
      items: [{ id: "a" }, { id: "b" }],
      selectedId: "a",
      path: ["a", "b"],
    };
    expect(afterAccessRevoked(state, "a")).toEqual({
      items: [{ id: "b" }],
      selectedId: null,
      path: ["b"],
    });
  });

  it("map failure keeps the list usable with a retry", () => {
    const view = mapFailureView();
    expect(view.message).toBe("نقشه بارگذاری نشد");
    expect(view.listUsable).toBe(true);
    expect(view.retryLabel).toBe("تلاش دوباره");
  });
});

describe("D07 decision card and action", () => {
  it("price label never calls an unknown price free", () => {
    expect(priceLabelFor({ priceModel: "free", priceKnown: false })).toBe("قیمت نامشخص");
    expect(priceLabelFor({ priceModel: "free", priceKnown: true })).toBe("رایگان");
    expect(priceLabelFor({ priceModel: "paid", priceKnown: true })).toBe("پرداختی");
  });

  it("capacity status reflects remaining seats", () => {
    expect(capacityStatusFor(plan({ capacity: 10, seatsTaken: 2 }))).toContain("۸");
    expect(capacityStatusFor(plan({ capacity: 10, seatsTaken: 10 }))).toBe("تکمیل ظرفیت");
    expect(capacityStatusFor(plan({ capacity: null, seatsTaken: 0 }))).toBe("ظرفیت نامحدود");
  });

  it("maps kind and join policy to the one primary action", () => {
    expect(decisionAction(plan({ kind: "event" }), "none").label).toBe("انتخاب سانس / رزرو");
    expect(decisionAction(plan({ kind: "plan", joinPolicy: "open" }), "none").label).toBe("پیوستن");
    expect(decisionAction(plan({ kind: "plan", joinPolicy: "approval" }), "none").label).toBe("درخواست عضویت");
    expect(decisionAction(plan({ kind: "venue" }), "none").label).toBe("افزودن به پلن");
  });

  it("distinguishes request-sent, member, completed, cancelled and ended", () => {
    expect(decisionAction(plan(), "request_sent").label).toBe("درخواست ارسال شد");
    expect(decisionAction(plan(), "member").label).toBe("عضو هستی");
    expect(decisionAction(plan(), "completed").label).toBe("تکمیل شده");
    expect(decisionAction(plan({ status: "cancelled" }), "none").label).toBe("لغو شده");
    expect(decisionAction(plan({ status: "completed" }), "none").label).toBe("برگزار شد");
  });

  it("a guest action requires login; a signed-in action does not", () => {
    expect(decisionAction(plan({ kind: "event" }), "guest").requiresLogin).toBe(true);
    expect(decisionAction(plan({ kind: "event" }), "none").requiresLogin).toBe(false);
  });

  it("waitlist is not offered because it is not supported", () => {
    expect(waitlistSupported()).toBe(false);
  });

  it("the card's time and price come from the same session", () => {
    const card = buildDecisionCard({
      plan: plan({ priceModel: "paid", priceUnit: "نفر" }),
      displayKey: "plan:p1:35.70000,51.40000",
      session: {
        occurrenceId: "o1",
        startsAt: "2026-12-23T14:30:00.000Z",
        endsAt: "2026-12-23T15:30:00.000Z",
        priceModel: "paid",
        priceKnown: true,
      },
      relation: "none",
    });
    expect(card.session?.occurrenceId).toBe("o1");
    expect(card.priceLabel).toBe("پرداختی");
    expect(card.priceUnit).toBe("نفر");
    expect(card.action.kind).toBe("join");
  });

  it("after login the selection is kept and the action is not auto-finalized", () => {
    const state = { selectedId: "p1", pendingAction: "join" as const };
    expect(afterLogin(state)).toEqual(state);
  });
});

describe("D08 add to plan", () => {
  beforeEach(() => devResetStopStore());

  const base = {
    planId: "plan1",
    planVersion: 1,
    source: { kind: "event" as const, id: "e1", occurrenceId: "o1", venueId: "v1" },
    title: "سانس اول",
    startsAt: "2026-12-23T14:30:00.000Z",
    endsAt: "2026-12-23T15:30:00.000Z",
    userId: "u1",
    hostId: "u1",
    planStatus: "draft",
    sessionStatus: "scheduled",
    sessionStartsAt: "2026-12-23T14:30:00.000Z",
    expectedSessionStartsAt: "2026-12-23T14:30:00.000Z",
    now: Date.parse("2026-12-23T13:30:00.000Z"),
  };

  it("adds a stop and reports success only after the save", () => {
    const result = addStopToPlan(base);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.created).toBe(true);
      expect(addToPlanSuccessView(result)).toEqual({
        message: "به پلن اضافه شد",
        viewPlanLabel: "مشاهدهٔ پلن",
        planId: "plan1",
      });
    }
    expect(devListStops("plan1")).toHaveLength(1);
  });

  it("a double click or retry never creates a duplicate", () => {
    const first = addStopToPlan(base);
    const second = addStopToPlan(base);
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.created).toBe(false);
      expect(second.stop.id).toBe(first.stop.id);
    }
    expect(devListStops("plan1")).toHaveLength(1);
  });

  it("only the host may edit the plan", () => {
    const result = addStopToPlan({ ...base, userId: "u2" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("forbidden");
  });

  it("a cancelled session is rejected with a review message", () => {
    const result = addStopToPlan({ ...base, sessionStatus: "cancelled" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("session_cancelled");
      expect(result.message).toContain("بازبینی");
    }
  });

  it("a changed session start is rejected with a review message", () => {
    const result = addStopToPlan({ ...base, sessionStartsAt: "2026-12-23T16:00:00.000Z" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("session_changed");
  });

  it("a stale plan version is rejected without losing other edits", () => {
    addStopToPlan(base);
    const stale = addStopToPlan({
      ...base,
      source: { kind: "event", id: "e2", occurrenceId: "o2", venueId: "v1" },
      planVersion: 0,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.code).toBe("version_conflict");
    expect(devListStops("plan1")).toHaveLength(1);
  });

  it("a failed save shows no success view", () => {
    const result = addStopToPlan({ ...base, userId: "u2" });
    expect(addToPlanSuccessView(result)).toBeNull();
  });

  it("conflict summary detects an overlap and ignores touching edges", () => {
    addStopToPlan(base);
    const stops = devListStops("plan1");
    expect(conflictSummary(stops, "2026-12-23T15:00:00.000Z", "2026-12-23T16:00:00.000Z").hasConflict).toBe(true);
    expect(conflictSummary(stops, "2026-12-23T15:30:00.000Z", "2026-12-23T16:30:00.000Z").hasConflict).toBe(false);
  });

  it("stopKey is plan + kind + id + occurrence", () => {
    expect(stopKey("plan1", { kind: "event", id: "e1", occurrenceId: "o1", venueId: null })).toBe(
      "plan1|event|e1|o1",
    );
  });

  it("a minimal private draft is compatible with the stop", () => {
    const draft = minimalDraftFor(base.source, "پلن تازه");
    expect(draft.visibility).toBe("private");
    expect(draft.status).toBe("draft");
    expect(draft.joinPolicy).toBe("invite_only");
    expect(draft.source).toEqual(base.source);
  });
});

describe("D04 map + list interaction", () => {
  it("panel drag moves between 22 / 50 / 88 % states", () => {
    expect(panelAfterDrag("collapsed", 60)).toBe("half");
    expect(panelAfterDrag("half", 60)).toBe("expanded");
    expect(panelAfterDrag("expanded", 60)).toBe("expanded");
    expect(panelAfterDrag("expanded", -60)).toBe("half");
    expect(panelAfterDrag("half", 0)).toBe("half");
    expect(panelHeightPx("collapsed", 1000)).toBe(220);
    expect(panelHeightPx("half", 1000)).toBe(500);
    expect(panelHeightPx("expanded", 1000)).toBe(880);
  });

  it("desktop >1024 puts the list right and the map in the remaining space", () => {
    const d = desktopLayout(1440);
    expect(d.mode).toBe("desktop");
    expect(d.listWidthPx + d.mapWidthPx).toBe(1440);
    expect(desktopLayout(390).mode).toBe("mobile");
  });

  it("selecting a marker or a row selects it and opens the card", () => {
    const s = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "e1" });
    expect(s.selectedId).toBe("e1");
    expect(s.panel).toBe("half");
    expect(s.detailsOpen).toBe(false);
  });

  it("details is one explicit step", () => {
    let s = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_row", id: "e1" });
    s = mapInteractionReducer(s, { type: "open_details" });
    expect(s.detailsOpen).toBe(true);
  });

  it("programmatic camera movement does not create a selection cycle", () => {
    let s = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "e1" });
    s = mapInteractionReducer(s, { type: "camera_move_start" });
    expect(shouldIgnoreCameraSelection(s)).toBe(true);
    s = mapInteractionReducer(s, { type: "camera_move_end" });
    expect(shouldIgnoreCameraSelection(s)).toBe(false);
    expect(s.selectedId).toBe("e1");
  });

  it("Back closes details, then the panel, then returns to origin", () => {
    let s: MapInteractionState = { ...INITIAL_MAP_STATE, selectedId: "e1", detailsOpen: true, panel: "expanded", origin: "/home" };
    s = mapInteractionReducer(s, { type: "back" });
    expect(s.detailsOpen).toBe(false);
    expect(s.panel).toBe("expanded");
    s = mapInteractionReducer(s, { type: "back" });
    expect(s.panel).toBe("collapsed");
    s = mapInteractionReducer(s, { type: "back" });
    expect(s.origin).toBeNull();
  });

  it("removing the selected result clears the stale card immediately", () => {
    let s = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "e1" });
    s = mapInteractionReducer(s, { type: "open_details" });
    s = mapInteractionReducer(s, { type: "result_removed", id: "e1" });
    expect(s.selectedId).toBeNull();
    expect(s.detailsOpen).toBe(false);
  });

  it("restore brings back city, zoom, bounds, selection and scroll", () => {
    const snapshot = {
      city: "تهران",
      zoom: 14,
      bounds: [51.3, 35.6, 51.5, 35.8] as [number, number, number, number],
      selectedId: "e1",
      scrollTop: 320,
    };
    const s = mapInteractionReducer(INITIAL_MAP_STATE, { type: "restore", snapshot });
    expect(s.city).toBe("تهران");
    expect(s.zoom).toBe(14);
    expect(s.bounds).toEqual(snapshot.bounds);
    expect(s.selectedId).toBe("e1");
    expect(s.scrollTop).toBe(320);
  });

  it("changing city clears bounds and selection", () => {
    let s = mapInteractionReducer(INITIAL_MAP_STATE, { type: "select_marker", id: "e1" });
    s = mapInteractionReducer(s, { type: "confirm_area_search", bounds: [51.3, 35.6, 51.5, 35.8] });
    s = mapInteractionReducer(s, { type: "change_city", city: "شیراز" });
    expect(s.bounds).toBeNull();
    expect(s.selectedId).toBeNull();
  });
});

describe("D04/D07 analytics", () => {
  it("only the allowed events are accepted", () => {
    expect(sanitizeEvent({ name: "discovery_view" })).not.toBeNull();
    expect(sanitizeEvent({ name: "not_an_event" })).toBeNull();
  });

  it("contact info, raw search text, precise location and private ids are rejected", () => {
    for (const key of ["q", "phone", "email", "lat", "lng", "address", "userId", "planId", "token"]) {
      expect(sanitizeEvent({ name: "filter_applied", payload: { [key]: "x" } })).toBeNull();
    }
  });

  it("a retry with the same dedup key is not counted twice", () => {
    const rec = createEventRecorder();
    const ev = sanitizeEvent({ name: "marker_selected", payload: { kind: "event" }, dedupKey: "m1" })!;
    expect(rec.record(ev)).toBe(true);
    expect(rec.record(ev)).toBe(false);
    expect(rec.list()).toHaveLength(1);
  });

  it("success events are recorded only from server confirmation", () => {
    const rec = createEventRecorder();
    expect(isSuccessEvent("plan_stop_added")).toBe(true);
    expect(recordConfirmedSuccess(rec, "plan_stop_added", false, { kind: "event" })).toBe(false);
    expect(recordConfirmedSuccess(rec, "plan_stop_added", true, { kind: "event" }, "s1")).toBe(true);
    expect(recordConfirmedSuccess(rec, "plan_stop_added", true, { kind: "event" }, "s1")).toBe(false);
    expect(rec.list()).toHaveLength(1);
  });
});
