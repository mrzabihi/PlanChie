# Routing & Navigation

## 1. Contract

`RoutingProvider.directions(request)` accepts:

```ts
interface DirectionsRequest {
  origin: GeoPoint;
  destination: GeoPoint;
  mode?: "car" | "motorcycle";   // Neshan supports car + motorcycle
  alternative?: boolean;          // default true
  waypoints?: GeoPoint[];
  avoidTrafficZone?: boolean;
  avoidOddEvenZone?: boolean;
}
```

Returns `RouteResult`:

```ts
interface RouteResult {
  routes: Array<{
    encodedPolyline: string;   // Google-encoded polyline
    distanceMeters: number;
    durationSeconds: number;
    durationText: string;      // e.g. "۲۵ دقیقه"
  }>;
}
```

## 2. Modes

| Mode | Neshan support | Status |
|---|---|---|
| `car` | Yes (`type=car`) | Implemented |
| `motorcycle` | Yes (`type=motorcycle`) | Implemented |
| `walking` | Not in the official direction API | Not implemented — returns `INVALID_ARGUMENT` |
| `bicycle` | Not in the official direction API | Not implemented |
| `transit` | Not in the official direction API | Not implemented (see Resource B audit; unofficial scraping is not used) |

The provider interface declares `mode: "car" | "motorcycle"` for now; adding
walking/bicycle/transit requires a provider that supports them.

## 3. Alternatives and waypoints

- `alternative` defaults to `true` (owner decision) — the proxy passes it
  through and the response may contain multiple routes.
- `waypoints` are joined with `|` in `lat,lng` order via `waypointsToNeshan`.
- `avoidTrafficZone` / `avoidOddEvenZone` are passed as boolean query params
  when true (Tehran traffic scheme).

## 4. Live traffic

Routing is **never cached** — traffic is time-sensitive. The cache layer skips
the `routing` service. The governance budget still counts routing calls (cost
class `standard`).

## 5. Navigation UI

Not implemented in Phase 1. The `/map` page and `LocationPicker` use search +
reverse geocoding only. A route panel (origin/destination inputs, mode toggle,
alternative list, polyline on the map) is Phase 4.

## 6. Limitations

- No turn-by-turn step parsing yet (`parseDirectionResponse` sums leg
  distances/durations and keeps the overview polyline; step-level instructions
  are not exposed).
- No live traffic layer on the map (Neshan traffic tiles are a separate
  product).
- No isochrone/distance-matrix UI yet; request builders exist in
  `packages/core/src/geo/routing.ts` for later phases.
