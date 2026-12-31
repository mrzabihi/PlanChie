/**
 * Shared prop types for the Neshan map components.
 *
 * Kept separate from the implementation so server components can import the
 * types without pulling the client-only MapLibre bundle.
 */

export interface NeshanMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  /** D05 — cluster count (>1 renders a numbered cluster pin). */
  count?: number;
  /** D05 — kind drives the pin colour/icon. */
  kind?: "event" | "plan" | "venue";
  /** D04 — highlighted when it is the selected record. */
  selected?: boolean;
}

/** [west, south, east, north] — the directive's bbox order. */
export type MapBbox = [number, number, number, number];

export interface NeshanMapProps {
  /** Map center as `[lng, lat]` (MapLibre convention). */
  center?: [number, number];
  zoom?: number;
  markers?: NeshanMarker[];
  className?: string;
  /** CSS height for the map viewport (number → px). */
  height?: string | number;
  /** When false, disables pan/zoom gestures (still clickable for picking). */
  interactive?: boolean;
  /** Click-to-pick callback receiving `{lat, lng}` (normalized order). */
  onPick?: (lat: number, lng: number) => void;
  ariaLabel?: string;
  /** Optional copy shown in the unconfigured/error fallback. */
  fallbackNote?: string;
  /** D04 — the selected record id (highlighted pin). */
  selectedId?: string | null;
  /** D04 — called when the user selects a marker. */
  onSelectMarker?: (id: string) => void;
  /** D04 — called when the user selects a cluster (expand). */
  onSelectCluster?: (id: string) => void;
  /** D04 — called after a manual pan/zoom settles (debounced by the caller). */
  onViewportChange?: (bbox: MapBbox, zoom: number) => void;
  /** D04 — called when a programmatic camera move starts/ends. */
  onCameraMove?: (moving: boolean) => void;
  /** D04 — fit the map to these bounds when they change. */
  fitBounds?: MapBbox | null;
  /** D06 — retry the map after a failure. */
  onRetry?: () => void;
  /** D06 — show the «نقشه بارگذاری نشد» failure state. */
  failed?: boolean;
  /** D07 — called once when the map is unavailable (no key, or SDK load error). */
  onFail?: (reason: "not_configured" | "load_error") => void;
}
