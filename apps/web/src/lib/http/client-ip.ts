/**
 * Server-derived client identity for rate limits.
 *
 * Prefers the first hop of `x-forwarded-for` (set by the reverse proxy), then
 * `x-real-ip`, and falls back to a constant so a missing header still shares
 * one bucket instead of bypassing the limit.
 */
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first) return first.trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}
