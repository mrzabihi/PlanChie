/**
 * Next.js instrumentation hook — runs once when the server starts.
 *
 * Used for the production fail-closed guard: if a production build is started
 * with development-only auth flags set (AUTH_DEV_MODE / DEV_OTP_CODE), refuse
 * to boot rather than silently weakening security.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertNoDevAuthInProduction } = await import("@planchie/core");
    assertNoDevAuthInProduction();
  }
}
