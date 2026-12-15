import { defineConfig } from "drizzle-kit";

// No hard-coded credential fallback: a missing DATABASE_URL must fail loudly
// rather than silently target a local `planchie:planchie` database. drizzle-kit
// is only run by developers/CI that already have the env set.
const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is required to run drizzle-kit (no default credential).");
}

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: { url },
  verbose: true,
  strict: true,
});
