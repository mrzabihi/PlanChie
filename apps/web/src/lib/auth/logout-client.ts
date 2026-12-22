/**
 * SE04 — one logout path for every surface.
 *
 * After logout the next account on the same device must never see a frame of
 * the previous account's data. This helper:
 *  1. revokes the session server-side (`POST /api/auth/logout`),
 *  2. bumps the session epoch so any in-flight response from the previous
 *     account is discarded when it resolves,
 *  3. purges on-device traces (ST07) and session-scoped scroll positions,
 *  4. asks the service worker to drop cached private navigations,
 *  5. broadcasts a `planchie:logout` event so mounted components can abort
 *     their requests and clear local state.
 *
 * Pure browser code; safe to call repeatedly.
 */
import { purgeDeviceTraces } from "./device-traces";
import { bumpSessionEpoch } from "./session-epoch";

/** Event name broadcast on logout so mounted clients can abort/clear. */
export const LOGOUT_EVENT = "planchie:logout";

/** Session-scoped scroll keys written by `lib/scroll-restore.ts`. */
const SCROLL_PREFIX = "planchie:scroll:";

function clearScrollPositions(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key && key.startsWith(SCROLL_PREFIX)) keys.push(key);
    }
    for (const key of keys) window.sessionStorage.removeItem(key);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

function askServiceWorkerToClear(): void {
  try {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.ready
      .then((reg) => {
        reg.active?.postMessage({ type: "CLEAR_PRIVATE_CACHES" });
      })
      .catch(() => {
        /* no active worker — nothing to clear */
      });
  } catch {
    /* service worker unavailable */
  }
}

/**
 * Perform a full client-side logout. Resolves once the server has revoked the
 * session (or the request failed — the local purge still runs).
 */
export async function performLogout(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    /* network failure — still purge locally */
  }
  bumpSessionEpoch();
  purgeDeviceTraces();
  clearScrollPositions();
  askServiceWorkerToClear();
  try {
    window.dispatchEvent(new Event(LOGOUT_EVENT));
  } catch {
    /* event dispatch unavailable */
  }
}
