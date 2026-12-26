import { NextResponse } from "next/server";

/**
 * GET /api/notifications/push-config — the VAPID *public* key the browser needs
 * to create a push subscription.
 *
 * The public key is not a secret (it is sent to the push service in every
 * request), but it is still served from the server so there is one source of
 * truth (`VAPID_PUBLIC_KEY`) instead of a duplicated `NEXT_PUBLIC_*` copy.
 * Returns `{ publicKey: null }` when push is not configured, so the client can
 * show an honest "not available" state instead of failing silently.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null;
  return NextResponse.json({ publicKey }, { headers: NO_STORE });
}
