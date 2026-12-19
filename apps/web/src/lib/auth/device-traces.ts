/**
 * ST07 — purge on-device traces of the previous account.
 *
 * A shared device must never leak one account's preferences into the next
 * account. The legacy interest picker used to mirror world ids into
 * localStorage and a non-HttpOnly cookie; both are cleared here on logout so
 * the next account starts from a clean device. Account-scoped data (search
 * history, consent, interests) lives server-side and is never stored here.
 */

export const LEGACY_INTERESTS_KEY = "planchie-interests";

/** Clear the legacy shared-device interest traces. Safe to call repeatedly. */
export function purgeDeviceTraces(): void {
  try {
    window.localStorage.removeItem(LEGACY_INTERESTS_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
  try {
    document.cookie = `${LEGACY_INTERESTS_KEY}=; Path=/; SameSite=Lax; Max-Age=0`;
  } catch {
    /* cookie unavailable — nothing to clear */
  }
}
