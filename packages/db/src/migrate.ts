import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/**
 * Migration runner — separate from deploy (ADR-0007).
 * Applies SQL migrations in order with lock_timeout to avoid blocking.
 */

const connectionString =
  process.env.DATABASE_URL ?? "postgres://planchie:planchie@localhost:5432/planchie";

async function main() {
  const sql = postgres(connectionString, { max: 1 });
  const db = drizzle(sql);

  await sql`SET lock_timeout = '5s'`;
  await sql`SET statement_timeout = '60s'`;

  console.log("→ applying migrations…");
  await migrate(db, { migrationsFolder: "./migrations" });
  console.log("✓ migrations applied");

  await sql.end();
}

main().catch((err) => {
  console.error("✗ migration failed:", err);
  process.exit(1);
});
