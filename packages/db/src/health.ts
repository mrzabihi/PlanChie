import { sql } from "drizzle-orm";
import { db } from "./client";

/** Readiness check — verifies the DB connection is usable. */
export async function checkDbHealth(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    return false;
  }
}
