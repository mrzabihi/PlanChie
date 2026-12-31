"use client";

import Link from "next/link";
import { useEffect, useMemo, useReducer, useRef, useState, type PointerEvent } from "react";
import type { DiscoveryPlan } from "@planchie/core";
import {
  INITIAL_MAP_STATE,
  desktopLayout,
  mapInteractionReducer,
  panelHeightPx,
  shouldIgnoreCameraSelection,
  type MapInteractionState,
} from "@planchie/core/discovery/map-interaction";
import {
  afterAccessRevoked,
  classifyLocation,
  locationFallback,
  mapFailureView,
  mayRequestLocation,
  onlyDiscoverable,
  splitOnline,
  type LocationState,
} from "@planchie/core/discovery/access";
import {
  buildMapModel,
  clusterLabel,
  shouldOfferAreaSearch,
} from "@planchie/core/discovery/map";
import { NeshanMap, type NeshanMarker } from "@/components/map/neshan-map";
import type { MapBbox } from "@/components/map/types";
import { IconPin } from "@/components/ui/icons";
import { faTime } from "@/components/discover/rail-card";
import { ConfidentialLocationNote } from "@/components/discover/confidential-location-note";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";

/** D04 — coarse zoom bucket for analytics (never the exact zoom). */
function zoomBucket(zoom: number): string {
  if (zoom < 11) return "far";
  if (zoom < 14) return "mid";
  return "near";
}

/**
 * D04/D05/D06 — the shared map + list explorer.
 *
 * One surface used by both `/map` and `/discover?view=map`:
 *  - D04: three-state mobile panel (22/50/88 %), desktop list-right layout,
 *    marker↔row selection, programmatic camera guard, three-step Back,
 *    restore, result_removed, city change clears bounds.
 *  - D05: per-kind clustering below CLUSTER_MAX_ZOOM, same-point list at the
 *    last zoom, «جست‌وجو در این محدوده» after a manual pan.
 *  - D06: geolocation only after a tap, fallback on denial/timeout/poor
 *    accuracy, online results in their own section with no pins, invite-only
 *    plans never shown, map failure keeps the list usable.
 *
 * Honest by construction: only plans with verified coordinates become pins;
 * nothing is fabricated.
 */
export function MapExplorer({
  items,
  tz,
  initialCity = null,
  height = 460,
  origin = null,
  near = false,
}: {
  items: DiscoveryPlan[];
  tz: string;
  initialCity?: string | null;
  height?: number;
  origin?: string | null;
  /** D01 — arrived from the «نزدیک من» shortcut: prompt for the tap, never auto-request. */
  near?: boolean;
}) {
  const [state, dispatch] = useReducer(mapInteractionReducer, {
    ...INITIAL_MAP_STATE,
    city: initialCity,
    origin,
  });
  const [location, setLocation] = useState<LocationState>({ kind: "idle" });
  const [mapFailed, setMapFailed] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(1280);
  const listRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const restoredRef = useRef(false);
  const [restored, setRestored] = useState(false);
  // D04 — per-surface restore key (the map state is per tab, never shared).
  const restoreKey = `planchie:map:${origin ?? "map"}`;

  // D06 — invite-only / cancelled / archived records never appear.
  const discoverable = useMemo(() => onlyDiscoverable(items), [items]);
  const { onsite, online } = useMemo(() => splitOnline(discoverable), [discoverable]);

  // D05 — the map model for the current zoom.
  const model = useMemo(() => buildMapModel(onsite, state.zoom), [onsite, state.zoom]);

  // D04 — desktop layout (>1024px → list right, map remaining).
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const layout = desktopLayout(viewportWidth);

  // D04/D06 — when the selected result disappears (or access is revoked), the
  // stale card clears immediately and the stored restore snapshot is dropped
  // so the revoked record cannot come back on reload.
  useEffect(() => {
    if (!state.selectedId) return;
    if (discoverable.some((p) => p.id === state.selectedId)) return;
    const cleared = afterAccessRevoked(
      { items: discoverable, selectedId: state.selectedId, path: [state.selectedId] },
      state.selectedId,
    );
    dispatch({ type: "result_removed", id: state.selectedId });
    if (cleared.selectedId === null) {
      try {
        window.sessionStorage.removeItem(restoreKey);
      } catch {
        /* storage may be unavailable — clearing is best-effort */
      }
    }
  }, [discoverable, state.selectedId, restoreKey]);

  // D04 — restore city, zoom, bounds, selected id, panel and scroll position
  // once on mount (G-29). Filters live in the URL, so they survive on their own.
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = window.sessionStorage.getItem(restoreKey);
      if (raw) {
        const snapshot = JSON.parse(raw) as Partial<MapInteractionState>;
        if (snapshot && typeof snapshot === "object") {
          dispatch({ type: "restore", snapshot });
        }
      }
    } catch {
      /* storage may be unavailable — restoration is best-effort */
    }
    setRestored(true);
  }, [restoreKey]);

  // D04 — persist the interaction state so Back/return restores it.
  useEffect(() => {
    if (!restored) return;
    try {
      window.sessionStorage.setItem(
        restoreKey,
        JSON.stringify({
          panel: state.panel,
          selectedId: state.selectedId,
          city: state.city,
          bounds: state.bounds,
          viewport: state.viewport,
          zoom: state.zoom,
          scrollTop: state.scrollTop,
        }),
      );
    } catch {
      /* ignore */
    }
  }, [restored, restoreKey, state.panel, state.selectedId, state.city, state.bounds, state.viewport, state.zoom, state.scrollTop]);

  // D04 — restore the list scroll position after the snapshot is applied.
  useEffect(() => {
    if (listRef.current && state.scrollTop > 0) {
      listRef.current.scrollTop = state.scrollTop;
    }
  }, [state.scrollTop]);

  // D04 — Escape closes details, then the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dispatch({ type: "back" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // D05 — markers + clusters → NeshanMarker[].
  const markers: NeshanMarker[] = useMemo(() => {
    const out: NeshanMarker[] = [];
    for (const m of model.markers) {
      out.push({
        id: m.id,
        lat: m.lat,
        lng: m.lng,
        label: m.label,
        count: m.count,
        kind: m.kind,
        selected: m.id === state.selectedId,
      });
    }
    for (const c of model.clusters) {
      out.push({
        id: c.id,
        lat: c.center.lat,
        lng: c.center.lng,
        label: clusterLabel(c),
        count: c.count,
        kind: c.kind,
      });
    }
    return out;
  }, [model, state.selectedId]);

  const selected = state.selectedId
    ? discoverable.find((p) => p.id === state.selectedId) ?? null
    : null;

  const offerAreaSearch = shouldOfferAreaSearch(state.viewport, state.bounds);

  const onSelectMarker = (id: string) => {
    if (shouldIgnoreCameraSelection(state)) return;
    const hit = discoverable.find((p) => p.id === id);
    trackDiscoveryEvent("marker_selected", {
      origin: origin ?? "/map",
      kind: hit?.kind ?? "plan",
      zoomBucket: zoomBucket(state.zoom),
    });
    dispatch({ type: "select_marker", id });
  };

  const onSelectCluster = (id: string) => {
    const cluster = model.clusters.find((c) => c.id === id);
    if (!cluster) return;
    trackDiscoveryEvent("area_search", {
      origin: origin ?? "/map",
      kind: cluster.kind,
      zoomBucket: zoomBucket(Math.min(18, state.zoom + 2)),
    });
    dispatch({ type: "zoom", zoom: Math.min(18, state.zoom + 2) });
    dispatch({ type: "confirm_area_search", bounds: cluster.bounds });
  };

  const onViewportChange = (bbox: MapBbox, zoom: number) => {
    if (shouldIgnoreCameraSelection(state)) return;
    dispatch({ type: "pan", viewport: bbox });
    dispatch({ type: "zoom", zoom });
  };

  const onCameraMove = (moving: boolean) => {
    dispatch({ type: moving ? "camera_move_start" : "camera_move_end" });
  };

  const confirmAreaSearch = () => {
    if (!state.viewport) return;
    trackDiscoveryEvent("area_search", {
      origin: origin ?? "/map",
      zoomBucket: zoomBucket(state.zoom),
    });
    dispatch({ type: "confirm_area_search", bounds: state.viewport });
  };

  // D04/D07 — a marker/row selection is a `marker_selected` event; the
  // payload carries only the coarse origin, kind and zoom bucket.
  const selectRow = (id: string, kind: string) => {
    trackDiscoveryEvent("marker_selected", {
      origin: origin ?? "/map",
      kind,
      zoomBucket: zoomBucket(state.zoom),
    });
    dispatch({ type: "select_row", id });
  };

  // D06 — the map failed to load; the list stays usable. Recorded once per
  // failure (the retry button resets the flag, so a retry is not double-counted
  // unless it fails again). A missing map key keeps the honest «به‌زودی»
  // fallback; only a real load error switches to «نقشه بارگذاری نشد».
  const onMapFail = (reason: "not_configured" | "load_error") => {
    if (reason === "load_error") setMapFailed(true);
    trackDiscoveryEvent("map_failed", {
      origin: origin ?? "/map",
      reason,
    });
  };

  // D04 — pointer drag on the mobile panel handle (delta + = up → taller).
  const onHandlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    dragStartY.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onHandlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) return;
    const delta = dragStartY.current - e.clientY;
    dragStartY.current = null;
    if (Math.abs(delta) > 40) dispatch({ type: "drag_panel", delta });
  };
  const onHandlePointerCancel = () => {
    dragStartY.current = null;
  };

  // D06 — geolocation only after an explicit tap.
  const requestLocation = () => {
    if (!mayRequestLocation(location, true)) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocation(classifyLocation(null, "unsupported"));
      return;
    }
    setLocation({ kind: "requested" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation(
          classifyLocation(
            {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracyM: pos.coords.accuracy,
            },
            null,
          ),
        );
      },
      (err) => {
        const reason =
          err.code === 1 ? "denied" : err.code === 3 ? "timeout" : "unsupported";
        setLocation(classifyLocation(null, reason));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  };

  const failure = mapFailureView();
  const usefulHeight = Math.max(320, height);
  const panelPx = panelHeightPx(state.panel, usefulHeight);

  const list = (
    <div
      ref={listRef}
      className="map-explorer__list"
      onScroll={(e) => dispatch({ type: "scroll", scrollTop: e.currentTarget.scrollTop })}
    >
      {onsite.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <IconPin size={26} />
          </span>
          <h2 className="empty-state__title">تجربه‌ای با موقعیت مشخص نیست</h2>
          <p className="empty-state__text">
            وقتی تجربه‌ای با آدرس دقیق منتشر شود، روی نقشه هم دیده می‌شود
          </p>
          <Link href="/discover" className="btn btn--sm">
            کشف تجربه‌ها
          </Link>
        </div>
      ) : (
        <div className="plan-rows">
          {onsite.map((p) => {
            const time = faTime(p.startsAt, tz);
            const isSelected = p.id === state.selectedId;
            return (
              <button
                key={p.id}
                type="button"
                className={`plan-row${isSelected ? " is-selected" : ""}`}
                aria-pressed={isSelected}
                onClick={() => selectRow(p.id, p.kind ?? "plan")}
              >
                <div>
                  <h2 className="plan-row__title">{p.title}</h2>
                  <div className="plan-row__meta">
                    {p.venue.venueName && (
                      <span className="exp-row__venue">
                        <IconPin size={13} />
                        {p.venue.venueName}
                      </span>
                    )}
                    {p.venue.city && <span>{p.venue.city}</span>}
                    {time && <span>{time}</span>}
                    <span>{p.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
                  </div>
                </div>
                <span className="plan-row__status" data-status="published">
                  {p.live ? "زنده" : "پیش‌رو"}
                </span>
                <span className="plan-row__arrow" aria-hidden="true">
                  ←
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* D05 — same-point list at the last zoom level (G-37). */}
      {model.samePoint.length > 0 && (
        <section className="map-explorer__same-point" aria-labelledby="same-point-heading">
          <h2 id="same-point-heading" className="map-explorer__same-point-title">
            در همین نقطه ({model.samePoint.length.toLocaleString("fa-IR")})
          </h2>
          <div className="plan-rows">
            {model.samePoint.map((r) => (
              <button
                key={r.displayKey}
                type="button"
                className={`plan-row${r.id === state.selectedId ? " is-selected" : ""}`}
                aria-pressed={r.id === state.selectedId}
                onClick={() => selectRow(r.id, r.kind)}
              >
                <div>
                  <h2 className="plan-row__title">{r.title}</h2>
                  <div className="plan-row__meta">
                    <span>{r.kind === "event" ? "رویداد" : r.kind === "venue" ? "مکان" : "پلن"}</span>
                    {r.hasSessionSelector && (
                      <span>{r.sessions.length.toLocaleString("fa-IR")} نوبت</span>
                    )}
                  </div>
                </div>
                <span className="plan-row__arrow" aria-hidden="true">
                  ←
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* D06 — online results live in their own section, never pinned. */}
      {online.length > 0 && (
        <section className="map-explorer__online" aria-labelledby="online-heading">
          <h2 id="online-heading" className="map-explorer__online-title">
            تجربه‌های آنلاین ({online.length.toLocaleString("fa-IR")})
          </h2>
          <div className="plan-rows">
            {online.map((p) => (
              <Link
                key={p.id}
                href={`/plans/${p.id}`}
                className="plan-row"
                onClick={() =>
                  trackDiscoveryEvent("detail_opened", {
                    origin: origin ?? "/map",
                    kind: p.kind ?? "plan",
                  })
                }
              >
                <div>
                  <h2 className="plan-row__title">{p.title}</h2>
                  <div className="plan-row__meta">
                    <span>آنلاین</span>
                    {faTime(p.startsAt, tz) && <span>{faTime(p.startsAt, tz)}</span>}
                    <span>{p.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
                  </div>
                </div>
                <span className="plan-row__arrow" aria-hidden="true">
                  ←
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <div
      className={`map-explorer map-explorer--${layout.mode}`}
      style={
        layout.mode === "desktop"
          ? { gridTemplateColumns: `${layout.listWidthPx}px 1fr` }
          : undefined
      }
    >
      <div className="map-explorer__map" style={{ height }}>
        {mapFailed ? (
          <div className="map-explorer__failure" role="alert">
            <p>{failure.message}</p>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setMapFailed(false);
                setRetryTick((n) => n + 1);
              }}
            >
              {failure.retryLabel}
            </button>
          </div>
        ) : (
          <NeshanMap
            key={retryTick}
            markers={markers}
            zoom={state.zoom}
            height={height}
            ariaLabel="نقشهٔ تجربه‌ها"
            fallbackNote="نمای نقشهٔ واقعی به کلید عمومی نقشه نیاز دارد و هنوز پیکربندی نشده است؛ تا آن موقع، فهرست همین تجربه‌ها را نشان می‌دهد، بدون هیچ نقطهٔ ساختگی"
            selectedId={state.selectedId}
            onSelectMarker={onSelectMarker}
            onSelectCluster={onSelectCluster}
            onViewportChange={onViewportChange}
            onCameraMove={onCameraMove}
            fitBounds={state.bounds}
            failed={mapFailed}
            onFail={onMapFail}
            onRetry={() => {
              setMapFailed(false);
              setRetryTick((n) => n + 1);
            }}
          />
        )}

        {/* D06 — location is requested only after this tap. */}
        <div className="map-explorer__tools">
          {near && location.kind === "idle" && (
            <p className="map-explorer__location-note" role="status">
              برای دیدن تجربه‌های نزدیک تو، دکمهٔ «موقعیت من» را بزن
            </p>
          )}
          <button type="button" className="btn btn--sm" onClick={requestLocation}>
            موقعیت من
          </button>
          {location.kind === "failed" && (
            <p className="map-explorer__location-note" role="status">
              {locationFallback(location.reason).message}
            </p>
          )}
          {location.kind === "granted" && (
            <p className="map-explorer__location-note" role="status">
              موقعیت تو پیدا شد
            </p>
          )}
        </div>

        {/* D05 — offer an area search after a manual pan. */}
        {offerAreaSearch && (
          <button
            type="button"
            className="btn btn--sm map-explorer__area-search"
            onClick={confirmAreaSearch}
          >
            جست‌وجو در این محدوده
          </button>
        )}
      </div>

      {/* D04 — mobile bottom panel with three states; desktop shows the list. */}
      {layout.mode === "mobile" ? (
        <section
          className="map-explorer__panel"
          style={{ height: panelPx }}
          aria-label="فهرست تجربه‌ها"
        >
          <div className="map-explorer__panel-head">
            <button
              type="button"
              className="map-explorer__handle"
              aria-label="تغییر اندازهٔ فهرست"
              onPointerDown={onHandlePointerDown}
              onPointerUp={onHandlePointerUp}
              onPointerCancel={onHandlePointerCancel}
              onClick={() =>
                dispatch({
                  type: "set_panel",
                  panel:
                    state.panel === "collapsed"
                      ? "half"
                      : state.panel === "half"
                        ? "expanded"
                        : "collapsed",
                })
              }
            />
            <span className="map-explorer__count">
              {model.total.toLocaleString("fa-IR")} گزینه روی نقشه
            </span>
            {state.panel !== "collapsed" && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => dispatch({ type: "back" })}
              >
                بازگشت
              </button>
            )}
          </div>
          {state.panel !== "collapsed" && list}
        </section>
      ) : (
        <div className="map-explorer__side">{list}</div>
      )}

      {/* D04 — the selected card (one explicit step to details). */}
      {selected && (
        <div className="map-explorer__card" role="dialog" aria-label={selected.title}>
          <div className="map-explorer__card-head">
            <h3>{selected.title}</h3>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => dispatch({ type: "result_removed", id: selected.id })}
            >
              بستن
            </button>
          </div>
          <p className="map-explorer__card-meta">
            {selected.venue.venueName ?? selected.venue.city ?? "مکان نامشخص"}
            {faTime(selected.startsAt, tz) ? ` · ${faTime(selected.startsAt, tz)}` : ""}
          </p>
          {/* D06 — confidential location: coarse bounds + reveal note only. */}
          <ConfidentialLocationNote plan={selected} />
          <div className="map-explorer__card-actions">
            <Link
              href={`/plans/${selected.id}`}
              className="btn btn--sm"
              onClick={() =>
                trackDiscoveryEvent("detail_opened", {
                  origin: origin ?? "/map",
                  kind: selected.kind ?? "plan",
                })
              }
            >
              مشاهدهٔ جزئیات
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
