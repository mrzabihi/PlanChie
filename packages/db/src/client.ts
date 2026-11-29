import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index";

/**
 * Database client. One connection pool per process.
 * In Next.js, reuse across hot reloads via globalThis.
 */

const connectionString =
  process.env.DATABASE_URL ?? "postgres://planchie:planchie@localhost:5432/planchie";

function createClient() {
  const sql = postgres(connectionString, {
    max: Number(process.env.DB_POOL_MAX ?? 10),
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(sql, { schema });
}

type Db = ReturnType<typeof createClient>;

const globalForDb = globalThis as unknown as { __planchieDb?: Db };

export const db: Db = globalForDb.__planchieDb ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__planchieDb = db;
}

export type { Db };
export { schema };
