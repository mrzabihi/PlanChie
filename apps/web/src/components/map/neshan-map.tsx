"use client";

/**
 * NeshanMap — reusable RTL MapLibre map backed by the Neshan platform SDK.
 *
 * Honest by construction (non-negotiable #5): it only renders a real map when
 * `NEXT_PUBLIC_NESHAN_MAP_API_KEY` is present. The map tile key is a *public*
 * quota credential per the SDK docs ("not secret in any meaningful sense"),
 * which is why it is the one Neshan credential exposed to the client. The
 * *service* key (search/geocode/routing/region) stays server-only.
 *
 * Without a key, or on a browser without WebGL2, it renders the same
 * "نقشهٔ زنده به‌زودی" fallback as the rest of the app — never a fake map,
 * never fabricated pins.
 *
 * Coordinates follow the project convention: MapLibre `center`/`setLngLat`
 * take `[lng, lat]`; the `markers`/`onPick` props use `{lat, lng}`.
 *
 * D04/D05/D06 additions:
 *  - `selectedId` highlights the selected pin; `onSelectMarker` reports a click.
 *  - `count > 1` renders a numbered cluster pin; `onSelectCluster` reports it.
 *  - `onViewportChange` fires after a manual pan/zoom settles (debounced).
 *  - `onCameraMove` brackets programmatic camera moves so the caller can
 *    ignore the selection cycle they would otherwise cause.
 *  - `fitBounds` fits the map to a bbox when it changes.
 *  - `failed` / `onRetry` render «نقشه بارگذاری نشد» with a retry button.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import "@neshan-maps-platform/maplibre-sdk/style.css";
import type { MapBbox, NeshanMarker, NeshanMapProps } from "./types";

const DEFAULT_CENTER: [number, number] = [51.389, 35.6892]; // Tehran
const DEFAULT_ZOOM = 12;
const MAP_KEY = process.env.NEXT_PUBLIC_NESHAN_MAP_API_KEY;
/** D04 — viewport changes are reported only after the map settles. */
const VIEWPORT_DEBOUNCE_MS = 300;

type MapStatus = "idle" | "loading" | "ready" | "error";

export function NeshanMap({
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  markers = [],
  className,
  height = 420,
  interactive = true,
  onPick,
  ariaLabel = "نقشه",
  fallbackNote = "نقشه به کلید عمومی نقشه نیاز دارد و هنوز پیکربندی نشده است",
  selectedId = null,
  onSelectMarker,
  onSelectCluster,
  onViewportChange,
  onCameraMove,
  fitBounds = null,
  onRetry,
  failed = false,
  onFail,
}: NeshanMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // MapLibre Map/Marker instances are created and owned entirely inside this
  // client effect; the SDK is dynamically imported so SSR never touches `window`.
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [status, setStatus] = useState<MapStatus>("idle");
  const [retryTick, setRetryTick] = useState(0);

  // Keep the latest callbacks in refs so the map listeners never need to be
  // re-bound (re-binding would tear down and recreate the map).
  const onSelectMarkerRef = useRef(onSelectMarker);
  const onSelectClusterRef = useRef(onSelectCluster);
  const onViewportChangeRef = useRef(onViewportChange);
  const onCameraMoveRef = useRef(onCameraMove);
  const onFailRef = useRef(onFail);
  onSelectMarkerRef.current = onSelectMarker;
  onSelectClusterRef.current = onSelectCluster;
  onViewportChangeRef.current = onViewportChange;
  onCameraMoveRef.current = onCameraMove;
  onFailRef.current = onFail;

  // NEXT_PUBLIC_* is inlined at build time, so this is known synchronously —
  // the fallback renders on first paint (no "loading" flash) and matches on
  // both server and client (no hydration mismatch).
  const configured = Boolean(MAP_KEY);

  // D07 — an unconfigured map is a map failure too (no key → no map). Report
  // it once so `map_failed` is recorded without changing the honest fallback.
  useEffect(() => {
    if (configured) return;
    onFailRef.current?.("not_configured");
  }, [configured]);

  // ── Init / teardown ──────────────────────────────────────────────────
  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    let map: any = null;

    (async () => {
      try {
        setStatus("loading");
        const mod = await import("@neshan-maps-platform/maplibre-sdk");
        const maplibregl = mod.default;

        if (cancelled || !containerRef.current) return;

        map = new maplibregl.Map({
          container: containerRef.current,
          style: "https://static.neshan.org/sdk/maplibre/styles/light.json",
          center,
          zoom,
          apiKey: MAP_KEY,
        });

        if (interactive) {
          map.addControl(
            new maplibregl.NavigationControl({ visualizePitch: true }),
            "top-left",
          );
        } else {
          map.boxZoom.disable();
          map.dragRotate.disable();
          map.scrollZoom.disable();
          map.doubleClickZoom.disable();
          map.keyboard.disable();
          map.touchZoomRotate.disable();
        }

        // D04 — report the viewport after a manual pan/zoom settles. The
        // debounce means no network request per frame.
        let settleTimer: ReturnType<typeof setTimeout> | null = null;
        const reportViewport = () => {
          if (settleTimer) clearTimeout(settleTimer);
          settleTimer = setTimeout(() => {
            const b = map.getBounds();
            const bbox: MapBbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
            onViewportChangeRef.current?.(bbox, map.getZoom());
          }, VIEWPORT_DEBOUNCE_MS);
        };
        map.on("moveend", reportViewport);
        map.on("zoomend", reportViewport);

        // D04 — bracket programmatic camera moves so the caller can ignore
        // the selection cycle they would otherwise cause.
        map.on("movestart", () => onCameraMoveRef.current?.(true));
        map.on("moveend", () => onCameraMoveRef.current?.(false));

        // A non-interactive map must still be clickable for picking (the
        // caller passes onPick explicitly), so we never block click here.
        mapRef.current = map;
        setStatus("ready");
      } catch (err) {
        // WebGL2 unavailable, tile host unreachable, etc. — honest fallback.
        if (!cancelled) {
          setStatus("error");
          onFailRef.current?.("load_error");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersRef.current = [];
      }
    };
  }, [configured, center[0], center[1], zoom, interactive, retryTick]);

  // ── Markers ──────────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready") return;

    // Drop previous markers.
    for (const m of markersRef.current) m?.remove?.();
    markersRef.current = [];

    void (async () => {
      const mod = await import("@neshan-maps-platform/maplibre-sdk");
      const maplibregl = mod.default;
      const next: any[] = [];
      for (const mk of markers) {
        const el = document.createElement("div");
        const isCluster = (mk.count ?? 1) > 1;
        el.className = [
          "neshan-map__pin",
          isCluster ? "neshan-map__pin--cluster" : "",
          mk.kind ? `neshan-map__pin--${mk.kind}` : "",
          mk.selected || mk.id === selectedId ? "is-selected" : "",
        ]
          .filter(Boolean)
          .join(" ");
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute(
          "aria-label",
          isCluster ? `${mk.count} گزینه در این محدوده` : mk.label ?? "مکان",
        );
        if (isCluster) {
          el.textContent = new Intl.NumberFormat("fa-IR").format(mk.count ?? 1);
        }
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (isCluster) onSelectClusterRef.current?.(mk.id);
          else onSelectMarkerRef.current?.(mk.id);
        });
        el.addEventListener("keydown", (ev: KeyboardEvent) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            if (isCluster) onSelectClusterRef.current?.(mk.id);
            else onSelectMarkerRef.current?.(mk.id);
          }
        });

        const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
          .setLngLat([mk.lng, mk.lat])
          .addTo(map);

        if (mk.label && !isCluster) {
          const popup = new maplibregl.Popup({ offset: 20, closeButton: false }).setText(mk.label);
          marker.setPopup(popup);
        }
        next.push(marker);
      }
      markersRef.current = next;
    })();
  }, [markers, status, selectedId]);

  // ── Fit bounds (D04) ─────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready" || !fitBounds) return;
    const [w, s, e, n] = fitBounds;
    if (![w, s, e, n].every((v) => Number.isFinite(v))) return;
    onCameraMoveRef.current?.(true);
    try {
      map.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 64, duration: 0 },
      );
    } catch {
      // A degenerate bbox (single point) — fall back to centring on it.
      map.jumpTo({ center: [(w + e) / 2, (s + n) / 2] });
    }
    onCameraMoveRef.current?.(false);
  }, [fitBounds, status]);

  // ── Click-to-pick ────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPick) return;
    const handler = (e: any) => {
      const { lng, lat } = e.lngLat;
      onPick(lat, lng);
    };
    map.on("click", handler);
    return () => map.off("click", handler);
  }, [onPick, status]);

  const style: CSSProperties = { height };

  if (!configured) {
    return <NeshanMapFallback note={fallbackNote} />;
  }
  if (failed || status === "error") {
    return (
      <NeshanMapFallback
        note="نقشه در این مرورگر یا اتصال در دسترس نیست"
        title="نقشه بارگذاری نشد"
        retryLabel={onRetry ? "تلاش دوباره" : undefined}
        onRetry={
          onRetry ??
          (() => {
            setStatus("idle");
            setRetryTick((t) => t + 1);
          })
        }
      />
    );
  }

  return (
    <div className={["neshan-map", className].filter(Boolean).join(" ")} style={style}>
      <div
        ref={containerRef}
        className="neshan-map__canvas"
        role="application"
        aria-label={ariaLabel}
      />
      {status !== "ready" && (
        <div className="neshan-map__loading" aria-live="polite">
          در حال بارگذاری نقشه…
        </div>
      )}
    </div>
  );
}

function NeshanMapFallback({
  note,
  title = "نقشهٔ زنده به‌زودی",
  retryLabel,
  onRetry,
}: {
  note: string;
  title?: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="neshan-map neshan-map--fallback">
      <div className="neshan-map__fallback-inner">
        <span className="neshan-map__fallback-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
            <path
              d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </span>
        <div>
          <p className="neshan-map__fallback-title">{title}</p>
          <p className="neshan-map__fallback-text">{note}</p>
          {retryLabel && onRetry && (
            <button type="button" className="btn btn--soft btn--sm" onClick={onRetry}>
              {retryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export type { NeshanMarker };
