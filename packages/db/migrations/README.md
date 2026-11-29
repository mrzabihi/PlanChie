# Migrations

All migrations are registered in Drizzle's journal (`meta/_journal.json`) and applied in
lexical order by `src/migrate.ts`.

| File | Kind | Purpose |
|---|---|---|
| `0000_extensions.sql` | custom | `pgcrypto`, `citext`, `pg_trgm`, `unaccent` — must exist before tables |
| `0001_init.sql` | generated | All 15 tables, indexes, CHECK constraints from `src/schema/` |
| `0002_invariants.sql` | custom | Composite FK + I3/I13 triggers — must run after tables exist |

## Rules

- **Never edit a generated migration** (`0001_*`). Change `src/schema/` and regenerate.
- **Custom migrations** (`--custom`) are for what Drizzle cannot express: extensions,
  composite FKs, triggers, partial-index predicates it can't model.
- **Invariants always go last** in their own trailing migration, so they run after the
  tables they reference.
- `pgvector` is added in R3 in its own migration.

## Regenerating

```bash
pnpm --filter @planchie/db generate   # after editing src/schema/
pnpm --filter @planchie/db migrate    # apply to DATABASE_URL
```
