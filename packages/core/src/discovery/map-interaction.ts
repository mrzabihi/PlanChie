/**
 * D04 — map + list interaction state machine.
 *
 * Pure reducer: the web layer dispatches events and renders the returned
 * state. The tests pin the transitions.
 *
 * Rules encoded here (directive §۴ D04):
 *  - Mobile bottom panel has three states: 22 / 50 / 88 % of useful space.
 *  - Open/close button plus drag; internal scroll; safe-area.
 *  - Desktop >1024px: list right, map remaining.
 *  - Selecting a marker brings the card into view; selecting a row
 *    highlights and brings the marker into view with padding.
 *  - Details button is one explicit step.
 *  - Programmatic camera movement must not create a fresh request or
 *    selection cycle.
 *  - Back first closes details, then the panel, then returns to origin.
 *  - Restore city, filters, zoom, bounds, selected id and scroll position.
 *  - When the selected result is removed, stale card and dependent path
 *    clear immediately.
 */

import type { Bbox } from "./map";

export type PanelState = "collapsed" | "half" | "expanded";

/** Panel heights as a fraction of useful space (22 / 50 / 88 %). */
export const PANEL_FRACTION: Record<PanelState, number> = {
  collapsed: 0.22,
  half: 0.5,
  expanded: 0.88,
};

export interface MapInteractionState {
  panel: PanelState;
  /** The selected record (marker or row) — drives the card. */
  selectedId: string | null;
  /** True when the details view is open (one explicit step from the card). */
  detailsOpen: boolean;
  /** The city the user is browsing. */
  city: string | null;
  /** The confirmed bounds (the last area search). */
  bounds: Bbox | null;
  /** The current viewport bounds (may differ after a manual pan). */
  viewport: Bbox | null;
  zoom: number;
  /** Scroll position of the list, restored on back. */
  scrollTop: number;
  /** The origin the user came from (for Back). */
  origin: string | null;
  /** True while a programmatic camera move is in flight. */
  cameraMoving: boolean;
}

export type MapInteractionEvent =
  | { type: "select_marker"; id: string }
  | { type: "select_row"; id: string }
  | { type: "open_details" }
  | { type: "close_details" }
  | { type: "set_panel"; panel: PanelState }
  | { type: "drag_panel"; delta: number }
  | { type: "pan"; viewport: Bbox }
  | { type: "zoom"; zoom: number }
  | { type: "confirm_area_search"; bounds: Bbox }
  | { type: "camera_move_start" }
  | { type: "camera_move_end" }
  | { type: "change_city"; city: string | null }
  | { type: "scroll"; scrollTop: number }
  | { type: "result_removed"; id: string }
  | { type: "back" }
  | { type: "restore"; snapshot: Partial<MapInteractionState> };

export const INITIAL_MAP_STATE: MapInteractionState = {
  panel: "collapsed",
  selectedId: null,
  detailsOpen: false,
  city: null,
  bounds: null,
  viewport: null,
  zoom: 12,
  scrollTop: 0,
  origin: null,
  cameraMoving: false,
};

/** D04 — the next panel state when the user drags by `delta` (px, + = up). */
export function panelAfterDrag(current: PanelState, delta: number): PanelState {
  const order: PanelState[] = ["collapsed", "half", "expanded"];
  const idx = order.indexOf(current);
  if (delta > 40) return order[Math.min(order.length - 1, idx + 1)]!;
  if (delta < -40) return order[Math.max(0, idx - 1)]!;
  return current;
}

/**
 * D04 — the reducer. Programmatic camera moves (`camera_move_start/end`) do
 * NOT change selection or trigger a request; they only flip `cameraMoving`.
 */
export function mapInteractionReducer(
  state: MapInteractionState,
  event: MapInteractionEvent,
): MapInteractionState {
  switch (event.type) {
    case "select_marker":
    case "select_row":
      // Selecting a marker or a row highlights it and opens the card. The
      // camera move that follows is programmatic and must not re-select.
      return { ...state, selectedId: event.id, detailsOpen: false, panel: state.panel === "collapsed" ? "half" : state.panel };
    case "open_details":
      if (state.selectedId === null) return state;
      return { ...state, detailsOpen: true };
    case "close_details":
      return { ...state, detailsOpen: false };
    case "set_panel":
      return { ...state, panel: event.panel };
    case "drag_panel":
      return { ...state, panel: panelAfterDrag(state.panel, event.delta) };
    case "pan":
      // A manual pan changes the viewport but NOT the confirmed bounds.
      return { ...state, viewport: event.viewport };
    case "zoom":
      return { ...state, zoom: event.zoom };
    case "confirm_area_search":
      return { ...state, bounds: event.bounds, viewport: event.bounds };
    case "camera_move_start":
      return { ...state, cameraMoving: true };
    case "camera_move_end":
      return { ...state, cameraMoving: false };
    case "change_city":
      // D05 — changing city clears the old bounds.
      if (event.city === state.city) return state;
      return { ...state, city: event.city, bounds: null, viewport: null, selectedId: null, detailsOpen: false };
    case "scroll":
      return { ...state, scrollTop: event.scrollTop };
    case "result_removed": {
      // D04 — when the selected result is removed, stale card and dependent
      // path clear immediately.
      if (state.selectedId !== event.id) return state;
      return { ...state, selectedId: null, detailsOpen: false };
    }
    case "back": {
      // D04 — Back first closes details, then the panel, then returns to origin.
      if (state.detailsOpen) return { ...state, detailsOpen: false };
      if (state.panel !== "collapsed") return { ...state, panel: "collapsed" };
      return { ...state, origin: null };
    }
    case "restore":
      // D04 — restore city, filters, zoom, bounds, selected id and scroll.
      return { ...state, ...event.snapshot };
  }
}

/** D04 — the panel height in px for a useful-space height. */
export function panelHeightPx(panel: PanelState, usefulHeightPx: number): number {
  return Math.round(usefulHeightPx * PANEL_FRACTION[panel]);
}

/** D04 — desktop layout: list right, map remaining (RTL: list is the first track). */
export function desktopLayout(viewportWidthPx: number): {
  mode: "mobile" | "desktop";
  listWidthPx: number;
  mapWidthPx: number;
} {
  if (viewportWidthPx > 1024) {
    const listWidthPx = Math.min(420, Math.round(viewportWidthPx * 0.34));
    return { mode: "desktop", listWidthPx, mapWidthPx: viewportWidthPx - listWidthPx };
  }
  return { mode: "mobile", listWidthPx: viewportWidthPx, mapWidthPx: viewportWidthPx };
}

/**
 * D04 — a programmatic camera move must not create a fresh request or
 * selection cycle. This guard is what the web layer checks before it
 * dispatches a selection from a camera event.
 */
export function shouldIgnoreCameraSelection(state: MapInteractionState): boolean {
  return state.cameraMoving;
}

/** D04 — the padding (px) the map must keep when bringing a marker into view. */
export const MARKER_VIEW_PADDING_PX = 64;
