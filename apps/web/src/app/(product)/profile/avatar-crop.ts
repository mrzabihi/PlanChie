/**
 * PR05 — pure square-crop math for the avatar cropper.
 *
 * The cropper shows a square viewport over the chosen image. The member can
 * zoom (1× … 3×) and pan; this module turns those controls into the exact
 * source rectangle to draw onto the square canvas. No DOM, no canvas — so the
 * geometry is unit-testable.
 */

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const CROP_MIN_ZOOM = 1;
export const CROP_MAX_ZOOM = 3;
export const CROP_OUTPUT_SIZE = 512;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Compute the square source rectangle for a crop.
 *
 * @param naturalW  source image width in pixels
 * @param naturalH  source image height in pixels
 * @param zoom      1 = the largest centred square; 3 = a third of that
 * @param offsetX   pan in [-1, 1] across the horizontal slack
 * @param offsetY   pan in [-1, 1] across the vertical slack
 */
export function computeCropRect(
  naturalW: number,
  naturalH: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
): CropRect {
  const w = Math.max(1, Math.floor(naturalW));
  const h = Math.max(1, Math.floor(naturalH));
  const z = clamp(Number.isFinite(zoom) ? zoom : 1, CROP_MIN_ZOOM, CROP_MAX_ZOOM);
  const base = Math.min(w, h);
  const side = Math.max(1, Math.round(base / z));
  const slackX = Math.max(0, w - side);
  const slackY = Math.max(0, h - side);
  const ox = clamp(Number.isFinite(offsetX) ? offsetX : 0, -1, 1);
  const oy = clamp(Number.isFinite(offsetY) ? offsetY : 0, -1, 1);
  const sx = Math.round(clamp(slackX / 2 + (ox * slackX) / 2, 0, slackX));
  const sy = Math.round(clamp(slackY / 2 + (oy * slackY) / 2, 0, slackY));
  return { sx, sy, sw: side, sh: side };
}

/** Output canvas dimensions for the cropped avatar (always square). */
export function cropOutputSize(): number {
  return CROP_OUTPUT_SIZE;
}
