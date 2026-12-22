# SR05 — برای مکان و زمان دیگری برنامه پیدا کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | برای مکان و زمان دیگری برنامه پیدا کنم |
| **وقتی** | در شهری غیر از تهران هستم |
| **آنگاه** | تهران فردا ساعت ۱۸ و رایگان را انتخاب می‌کنم |
| **بررسی‌ها** | فهرست و نقشه با منطقه زمانی مقصد هماهنگ شوند؛ فیلتر پلن روی نام کانال اعمال نشود |
| **برچسب‌ها** | `search`, `ui` |

## What was built

**Destination timezone core** — `packages/core/src/discovery/time.ts` (client-safe subpath `@planchie/core/discovery/time`):

- `DEFAULT_TZ = "Asia/Tehran"`, `isValidTimeZone(tz)` (IANA validation via `Intl`).
- `dayKeyInTz(ms, tz)` — `YYYY-MM-DD` in the destination zone; `hourInTz(ms, tz)` — local hour 0–23.
- `dayStartInTz(ms, tz)` / `windowEdgesInTz(now, tz)` — absolute epoch-ms edges of the destination's local day/week/soon windows (Tehran UTC+3:30, no DST; any IANA zone works).
- `faTimeInTz(iso, tz)` — Persian clock time in the destination zone (never the browser's local zone); `faHourLabel(hour)` — «۱۸:۰۰»; `nextDaysInTz(now, tz, count)` — the destination's next 14 days for the date filter.

**Destination catalog** — `packages/core/src/discovery/destinations.ts` (subpath `@planchie/core/discovery/destinations`):

- `DISCOVERY_DESTINATIONS` — the 12 pilot cities from `WEATHER_DESTINATIONS`, each with its IANA `tz`.
- `destinationByCity(city)` (normalized Persian name) and `tzForDestination(city)`.

**Readmodel** — `packages/core/src/discovery/readmodel.ts`:

- `bucketFor(plan, now, tz)` and `bucketCounts(plans, now, tz)` evaluate the day boundary in the destination timezone.
- `filterAndRank` now applies three hard filters in the destination timezone:
  - `destination` — hard city match (normalized region name); the soft saved-city preference stays in `city`.
  - `date` — hard local day match; **takes precedence over `when`**.
  - `hour` — hard local hour match (e.g. 18:00 Tehran).
- `collectDiscoveryPlans` passes `filters.tz` into `bucketCounts`.

**Query parsing** — `packages/core/src/discovery/query.ts`:

- Parses `destination` (trimmed), `date` (`YYYY-MM-DD` shape), `hour` (integer 0–23), `tz` (validated IANA name); invalid values are dropped, never coerced.

**UI** — `apps/web`:

- `rail-card.tsx` — `faTime(iso, tz)` formats in the destination zone; `RailCard` takes `tz`.
- `discover-client.tsx` — resolves `tz` from `filters.tz` → destination city → Tehran; passes it to every `RowCard`/`RailCard`; the map opens on the destination's coordinates (`center`); `activeCount` and the clear button include `date`, `hour`, `destination`, `tz`.
- `filter-bar.tsx` — new «تاریخ», «ساعت» and «مقصد» sheets; choosing a destination also sets its `tz`; clearing removes all of them.
- `discover/page.tsx` — computes `dateOptions` in the destination timezone and includes the new filters in `hasActiveFilters`.
- `discover-copy.ts` — new keys `filter_date`, `filter_hour`, `filter_destination`.

**Channel-name isolation** — the plan filter (`filterAndRank` / `planSearchScore`) only ranks plan fields (title, summary, venue, world); a channel-name query is answered by the typed search's separate `channel` group and never filters plans.

## Verification

- `npx vitest run packages/core/src/discovery/sr05.test.ts` → **18 tests passed** (timezone helpers across Tehran/Berlin, day edges, `faTimeInTz`, `faHourLabel`, `nextDaysInTz`, destination catalog, `date` precedence over `when`, `hour` in destination zone, hard `destination`, channel-name query isolation, `bucketFor` day boundary, query parsing validation, soft `city` vs hard `destination`).
- `npx vitest run` (full) → **130 files / 1376 tests passed** (34 pre-existing skips).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).

## Notes

- `time.ts` and `destinations.ts` are exported as client-safe subpaths so client components can format destination-local times without pulling the node-only core barrel into the browser bundle.
- Iran has one national timezone today; the per-destination `tz` field means a future non-Iranian destination only needs a catalog row, not a code change.
- The map's `center` only overrides the default when a destination is chosen; without one the map keeps its Tehran default.

## Independent review — Pending
