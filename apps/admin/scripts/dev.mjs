#!/usr/bin/env node
/**
 * Local dev launcher for the admin panel.
 *
 * The admin panel has two storage backends: an in-memory dev store (no DB) and
 * Postgres. The dev store is selected by `AUTH_DEV_MODE=1` (see `isDevAuthMode`
 * in `@planchie/core`). Without it, every admin request — including login —
 * hits Postgres. On a typical local machine Postgres is not running, so the
 * connection is refused and the login route returns a generic 500
 * («خطای غیرمنتظره») instead of a real auth result.
 *
 * This launcher defaults `AUTH_DEV_MODE` to "1" for `pnpm dev` so local login
 * works out of the box. An explicit value already present in the environment
 * (or in `.env.local`, which Next loads without overriding existing vars) still
 * wins. Production uses `next start`, never this script, and `isDevAuthMode()`
 * is hard-off whenever `NODE_ENV === "production"`.
 */
import { spawn } from "node:child_process";

process.env.AUTH_DEV_MODE ??= "1";

const port = process.env.PORT ?? "3001";
const child = spawn("next", ["dev", "-p", port], {
  stdio: "inherit",
  env: process.env,
  shell: process.platform === "win32",
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
