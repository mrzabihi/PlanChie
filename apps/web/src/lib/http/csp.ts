/**
 * P0-1 — Content-Security-Policy for the web app.
 *
 * A per-request nonce is generated in middleware and passed to Next through
 * the request `content-security-policy` header (Next reads the nonce from it
 * and stamps its own bootstrap scripts). The three render-blocking inline
 * scripts (theme / motion / splash) receive the same nonce from the layout.
 *
 * `'strict-dynamic'` lets the nonce-bearing Next bootstrap load its chunks
 * without listing every script host. `'unsafe-eval'` is added only in
 * development (React refresh needs it) and never in production.
 *
 * The map (Neshan/MapLibre) loads its style + tiles from static.neshan.org and
 * runs workers from blob: URLs, so those origins are allowed explicitly.
 */
export function buildWebCsp(nonce: string, isDev: boolean): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://static.neshan.org https://*.neshan.org",
    "font-src 'self'",
    "connect-src 'self' https://static.neshan.org https://*.neshan.org",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

/** A fresh, URL-safe nonce for one request. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
