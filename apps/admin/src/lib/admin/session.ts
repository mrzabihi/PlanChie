import { validateAdminSession } from "@planchie/core/admin";
import { readAdminSessionToken } from "./cookies";

/**
 * Resolve the current admin principal from the session cookie, or `null` when
 * there is no valid session. Server components and route handlers call this;
 * the middleware only does a lightweight cookie-presence gate (it must not
 * import the admin core, which pulls in Postgres on the edge runtime).
 */
export async function getCurrentAdmin() {
  const token = await readAdminSessionToken();
  if (!token) return null;
  return validateAdminSession(token);
}
