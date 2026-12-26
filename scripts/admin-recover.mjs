#!/usr/bin/env node
/**
 * Admin credential recovery (local dev store only).
 *
 * WHY THIS EXISTS
 * ---------------
 * The admin dev store persists the account (password hash) to
 * `apps/admin/.planchie-admin-dev.json` (or the file named by
 * `PLANCHIE_ADMIN_DEV_STORE`) so a locally set-up admin survives a restart. A
 * QA script that runs the first-run setup flow against the *shared* store
 * overwrites that account: it replaces the password hash with a throwaway one
 * that is discarded when the script exits. The owner's real password then no
 * longer matches, and every login fails.
 *
 * This tool restores the account to the documented bootstrap → setup flow:
 *
 *   passwordHash      ← hash of PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD (.env.local)
 *   mustChangePassword ← true   (forces /setup on next login)
 *   mfaEnabled        ← false   (admin auth is password-only, owner directive 2026-12-16)
 *   totpSecret        ← null
 *   lastTotpStep      ← null
 *   tempCredentialHash ← null
 *
 * It preserves the account identity (id, username, roles, userId, createdAt)
 * and appends a `credential_recovery` security event for the audit trail.
 *
 * SECURITY
 * --------
 * - The bootstrap password is read from apps/admin/.env.local and NEVER printed.
 * - The new hash is written to the store file only; it is never logged.
 * - Admin sign-in is username + password only (no MFA / Google Authenticator).
 *
 * USAGE
 * -----
 *   1. Stop the admin dev server (it holds the store in memory and would
 *      overwrite this edit on its next persist).
 *   2. node scripts/admin-recover.mjs [username]
 *   3. Restart the admin dev server.
 *   4. Open http://localhost:3001/login, sign in with the bootstrap password,
 *      then complete /setup (set a new password).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const APP_DIR = join(process.cwd(), "apps", "admin");
const STORE_FILE = process.env.PLANCHIE_ADMIN_DEV_STORE
  ? resolve(APP_DIR, process.env.PLANCHIE_ADMIN_DEV_STORE)
  : join(APP_DIR, ".planchie-admin-dev.json");
const ENV_FILE = join(APP_DIR, ".env.local");
const USERNAME = (process.argv[2] ?? "didevar_admin").toLowerCase();

// Must match packages/core/src/admin/password.ts exactly (P0-4 Argon2id).
// `argon2` is a dependency of @planchie/core, not of the repo root, so resolve
// it from the core package manifest.
const coreRequire = createRequire(join(process.cwd(), "packages", "core", "package.json"));
const argon2 = coreRequire("argon2");
const ARGON2_OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

async function hashPassword(password) {
  return argon2.hash(password, ARGON2_OPTIONS);
}

function readBootstrapPassword() {
  if (!existsSync(ENV_FILE)) {
    throw new Error(`missing ${ENV_FILE} — set PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD there`);
  }
  const env = readFileSync(ENV_FILE, "utf8");
  const m = env.match(/^PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD=(.+)$/m);
  if (!m) throw new Error("PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD is not set in apps/admin/.env.local");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

/**
 * The password to set. Defaults to the bootstrap password, but
 * `PLANCHIE_ADMIN_RECOVER_PASSWORD` overrides it so the operator can restore
 * the password they actually want to type. Passed via env (never argv, never a
 * file) so it does not land in shell history or the process list.
 */
function readRecoveryPassword() {
  const override = process.env.PLANCHIE_ADMIN_RECOVER_PASSWORD;
  if (override && override.length > 0) return override;
  return readBootstrapPassword();
}

async function main() {
  if (!existsSync(STORE_FILE)) {
    console.error(`No dev store at ${STORE_FILE}. Nothing to recover — start the admin server once to bootstrap.`);
    process.exit(1);
  }

  const store = JSON.parse(readFileSync(STORE_FILE, "utf8"));
  const accounts = Array.isArray(store.accounts) ? store.accounts : [];
  const account = accounts.find((a) => String(a.username).toLowerCase() === USERNAME);
  if (!account) {
    console.error(`No admin account "${USERNAME}" in the dev store.`);
    process.exit(1);
  }

  const password = readRecoveryPassword();
  const now = Date.now();

  account.passwordHash = await hashPassword(password);
  account.mustChangePassword = true;
  account.mfaEnabled = false;
  account.totpSecret = null;
  account.lastTotpStep = null;
  account.tempCredentialHash = null;

  store.events = Array.isArray(store.events) ? store.events : [];
  store.events.push({
    id: `recovery-${now}`,
    adminId: account.id,
    event: "credential_recovery",
    severity: "critical",
    ipHash: null,
    meta: { username: account.username, reason: "qa_setup_overwrote_credentials" },
    createdAt: now,
  });

  writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), "utf8");

  const source = process.env.PLANCHIE_ADMIN_RECOVER_PASSWORD
    ? "PLANCHIE_ADMIN_RECOVER_PASSWORD"
    : "bootstrap password from apps/admin/.env.local";
  console.log(`Recovered admin "${account.username}".`);
  console.log(`  password  → ${source} (not printed)`);
  console.log("  MFA       → disabled (password-only admin auth)");
  console.log("  sessions  → none persisted; restart the server to drop any in-memory session");
  console.log("");
  console.log("Next: restart the admin dev server, open http://localhost:3001/login,");
  console.log("sign in with that password, then complete /setup.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
