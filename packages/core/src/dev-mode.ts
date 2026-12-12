/**
 * Single gate for the "no database" LOCAL DEVELOPMENT mode.
 *
 * Several use-cases (auth, plans, …) have an in-memory fallback so the product
 * can be run and demoed on a machine with no Postgres. That fallback is ONLY
 * active when BOTH conditions hold:
 *
 *   1. `NODE_ENV !== "production"`  (never on staging/production builds)
 *   2. `AUTH_DEV_MODE === "1"`      (explicit opt-in via a git-ignored env file)
 *
 * If either condition fails, every dev store reports "inactive" and the real
 * database-backed use-cases run instead. There is no code path where a
 * production build can fall back to an in-memory store.
 *
 * The env var is named `AUTH_DEV_MODE` for historical reasons; it now gates the
 * whole no-DB dev mode, not just auth.
 */
export function isDevNoDbMode(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return process.env.AUTH_DEV_MODE === "1";
}

/**
 * Production fail-closed guard. If a production build is started with any
 * development-only auth flag set, that is a misconfiguration that would weaken
 * security — refuse loudly instead of silently ignoring it.
 *
 * Call this once at startup (instrumentation) and defensively at the top of the
 * OTP use-cases. It throws in production; it is a no-op everywhere else.
 */
export function assertNoDevAuthInProduction(): void {
  if (process.env.NODE_ENV !== "production") return;
  const offenders: string[] = [];
  if (process.env.AUTH_DEV_MODE === "1") offenders.push("AUTH_DEV_MODE");
  if (process.env.DEV_OTP_CODE) offenders.push("DEV_OTP_CODE");
  // Fail closed on missing/placeholder crypto secrets (SE02). In production the
  // OTP/session HMAC keys must come from the environment, never a committed
  // fallback (see auth/crypto.ts) — otherwise a leaked hash table is
  // brute-forceable offline. `OTP_SECRET` may be omitted (it falls back to
  // OTP_PEPPER), but if set it must be a real secret.
  const pepper = process.env.OTP_PEPPER;
  if (!pepper || pepper.includes("change-me")) offenders.push("OTP_PEPPER");
  const otpSecret = process.env.OTP_SECRET;
  if (otpSecret && otpSecret.includes("change-me")) offenders.push("OTP_SECRET");
  if (offenders.length > 0) {
    throw new Error(
      `Refusing to start: production auth/crypto is misconfigured (${offenders.join(
        ", ",
      )}). Set real secrets in the production environment.`,
    );
  }
}
