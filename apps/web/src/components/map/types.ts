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
}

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
}
