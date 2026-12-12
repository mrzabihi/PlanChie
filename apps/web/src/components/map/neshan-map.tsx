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
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import "@neshan-maps-platform/maplibre-sdk/style.css";
import type { NeshanMarker, NeshanMapProps } from "./types";

const DEFAULT_CENTER: [number, number] = [51.389, 35.6892]; // Tehran
const DEFAULT_ZOOM = 12;
const MAP_KEY = process.env.NEXT_PUBLIC_NESHAN_MAP_API_KEY;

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
  fallbackNote = "نقشه به کلید عمومی نقشه نیاز دارد و هنوز پیکربندی نشده است.",
}: NeshanMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // MapLibre Map/Marker instances are created and owned entirely inside this
  // client effect; the SDK is dynamically imported so SSR never touches `window`.
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [status, setStatus] = useState<MapStatus>("idle");

  // NEXT_PUBLIC_* is inlined at build time, so this is known synchronously —
  // the fallback renders on first paint (no "loading" flash) and matches on
  // both server and client (no hydration mismatch).
  const configured = Boolean(MAP_KEY);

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

        // A non-interactive map must still be clickable for picking (the
        // caller passes onPick explicitly), so we never block click here.
        mapRef.current = map;
        setStatus("ready");
      } catch (err) {
        // WebGL2 unavailable, tile host unreachable, etc. — honest fallback.
        if (!cancelled) setStatus("error");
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
  }, [configured, center[0], center[1], zoom, interactive]);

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
        el.className = "neshan-map__pin";
        el.setAttribute("role", "img");
        el.setAttribute("aria-label", mk.label ?? "مکان");

        const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
          .setLngLat([mk.lng, mk.lat])
          .addTo(map);

        if (mk.label) {
          const popup = new maplibregl.Popup({ offset: 20, closeButton: false }).setText(mk.label);
          marker.setPopup(popup);
        }
        next.push(marker);
      }
      markersRef.current = next;
    })();
  }, [markers, status]);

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
  if (status === "error") {
    return <NeshanMapFallback note="نقشه در این مرورگر یا اتصال در دسترس نیست." />;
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

function NeshanMapFallback({ note }: { note: string }) {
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
          <p className="neshan-map__fallback-title">نقشهٔ زنده به‌زودی</p>
          <p className="neshan-map__fallback-text">{note}</p>
        </div>
      </div>
    </div>
  );
}

export type { NeshanMarker };
