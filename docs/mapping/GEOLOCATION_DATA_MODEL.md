# Geolocation Data Model

## 1. Coordinate conventions

The project uses **one convention at every boundary** and converts only in
`packages/core/src/geo/coordinates.ts`:

| Boundary | Order | Example |
|---|---|---|
| App / DB / props | `{ lat, lng }` | `{ lat: 35.6892, lng: 51.389 }` |
| Neshan request params | `"lat,lng"` | `origin=35.6892,51.389` |
| Neshan route response | `[lng, lat]` | `[51.389, 35.6892]` |
| MapLibre `center`/`setLngLat` | `[lng, lat]` | `[51.389, 35.6892]` |
| DB `numeric(9,6)` | separate columns | `lat`, `lng` |

Helpers: `latLngToLngLat`, `lngLatToLatLng`, `latLngToNeshan`,
`lngLatToNeshan`, `parseLatLng`, `parseLngLat`, `waypointsToNeshan`,
`parseWaypoints`, `roundLatLng`, `isValidLatLng`.

Validation: latitude ∈ [-90, 90], longitude ∈ [-180, 180], finite numbers.
`isValidLatLng` rejects `NaN`, `Infinity`, and out-of-range values.

## 2. Existing schema

The database schema (Drizzle, `packages/db/src/schema/`) already has:

- **`plan_location`** — one row per plan venue: `plan_id` (FK), `lat`, `lng`
  (`numeric(9,6)`), `address_band` (the public coarse address band), optional
  `city`, `province`. Private plans' locations are never exposed in public
  read models.
- **`place`** — catalog places (name, category, location, source metadata).
- **`plan`** — has `world`, `visibility`, `status`, `starts_at`, etc.

The geo layer does **not** add a new table in Phase 1. It is a pure
request/response layer over the existing schema.

## 3. Logical entities (provider-agnostic)

```ts
interface GeoPoint { lat: number; lng: number }

interface PlaceResult {
  title: string;
  address: string;
  point: GeoPoint;
  category?: string;
  providerId: string;
}

interface ReverseGeocodeResult {
  formattedAddress: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  municipalityZone?: string;
  inTrafficZone?: boolean;
  inOddEvenZone?: boolean;
}

interface RouteResult {
  routes: Array<{
    encodedPolyline: string;
    distanceMeters: number;
    durationSeconds: number;
    durationText: string;
  }>;
}

interface RegionEntry { id: string; name: string }
```

## 4. Geospatial querying

- **Phase 1 (current):** bounding-box filtering in the read model
  (`lat BETWEEN … AND …`, `lng BETWEEN … AND …`) — no PostGIS dependency.
  See `docs/decisions/ADR-0015-geo-bbox-before-postgis.md`.
- **Future:** PostGIS `geography(Point,4326)` + GiST index when radius/nearest
  queries become a real requirement. The provider layer does not depend on it.

## 5. Privacy rules

- A plan's exact coordinates are only returned to users who can see the plan
  (public plan, or a member of a private plan). Public discovery shows the
  **address band** (coarse area), not the exact pin, for private plans.
- No live location is stored or shared. Location is only used for the
  user-initiated search/routing request and is not persisted server-side.
- Reverse geocoding of a user's current position is opt-in (browser geolocation
  permission) and the result is not logged with the user id.

## 6. Data provenance

Every provider response carries `provider` (e.g. `neshan`) and `cached`
(boolean). The admin usage panel shows per-provider call counts. No provider
response is ever fabricated; when no provider is configured the API returns
`NOT_CONFIGURED` (503).
