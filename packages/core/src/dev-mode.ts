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
  if (offenders.length > 0) {
    throw new Error(
      `Refusing to start: development-only auth flags are set in production (${offenders.join(
        ", ",
      )}). Remove them from the production environment.`,
    );
  }
}
