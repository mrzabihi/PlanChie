# Provider & Repository Audit

Audit date: 2026-12-15. Sources inspected via the GitHub API (`gh api`) and the
public web page. No code was copied from any repository.

## Resource A — `SepehrGhr/Neshan-MCP-Server`

| Field | Value |
|---|---|
| Repository | https://github.com/SepehrGhr/Neshan-MCP-Server |
| Version | `0.1.0` (`pyproject.toml`, `server.json`) |
| Language / runtime | Python ≥ 3.11, `mcp>=1.27`, `httpx`, `pydantic`, `diskcache` |
| License | **No LICENSE file in the repository** (GitHub API returns 404; `pyproject.toml` has no `license` field). A public repository without a license grants **no** reuse rights by default. |
| Stars / last update | 2 stars, updated 2026-11-09 |
| Transport | stdio or Streamable HTTP |

### Capabilities (from README)

- `geocode` — Persian/Latin address → ranked coordinate matches (with
  disambiguation via MCP elicitation).
- `reverse_geocode` — coordinates → structured Persian address, including
  Tehran traffic/odd-even zone flags.
- `get_directions` — traffic-aware car/motorcycle routing with turn-by-turn
  steps.
- `render_map` — static map image returned as an inline MCP image block (the
  API key never leaves the server).
- `get_distance_matrix` — many-to-many travel times/distances with an
  explosion guard.
- `solve_tsp` — optimal visiting order for a set of stops.
- `plan_errands` — composed: geocode → TSP → directions → map.
- `healthcheck`, `get_reference` — local budget/cache/audit state.
- Resources: `neshan://saved-places`, `neshan://usage`.
- Prompts: `plan_my_errands`, `commute_report`.

### Architecture worth referencing (not copying)

- **Single gateway** (`client.py`): every outbound call goes through
  cache lookup → budget check → network call (or mock fixture) → cache store.
- **Cost governance**: three independently-budgeted classes (`cheap` 500/day,
  `standard` 200/day, `expensive` 50/day) with a shared master cap (700/day),
  persisted across restarts.
- **Confirmation for expensive calls**: distance-matrix above a threshold asks
  first (elicitation or a single-use token).
- **Mock mode** (`NESHAN_MOCK=1`): recorded fixtures, zero credentials, 141
  offline tests. **Mock success is not live access.**
- **Key redaction** in the gateway; static maps returned as bytes so the key
  never appears in a URL.

### Reuse decision

**Architectural reference only — no source code reused.** The repository has no
license, so copying or adapting its code is not permitted without the author's
explicit permission. The *ideas* (single gateway, budget classes, confirmation
for expensive calls, mock fixtures) are independently reimplemented in
`packages/core/src/geo/governance.ts` and `cache.ts` in TypeScript.

## Resource B — `sepehr071/neshan-mcp`

| Field | Value |
|---|---|
| Repository | https://github.com/sepehr071/neshan-mcp |
| Version | `0.2.3` (`pyproject.toml`) |
| Language / runtime | Python ≥ 3.10, `mcp>=2.2`, `httpx`, `curl-cffi` |
| License | **PolyForm Noncommercial 1.0.0** (`license = "PolyForm-Noncommercial-1.0.0"`, LICENSE file present) |
| Stars / last update | 1 star, updated 2026-11-28 |
| Auth | **No API key** — it scrapes the public Neshan web map endpoints |
| Transport | stdio |

### Capabilities (11 tools, all `ns_` prefixed)

`ns_search`, `ns_place`, `ns_reviews`, `ns_photos`, `ns_nearby`,
`ns_reverse_geocode`, `ns_air_quality`, `ns_route`, `ns_travel_times`,
`ns_zone_check`, `ns_transit_route`.

Notable: car/motorcycle/bicycle/walking/bus/metro directions, travel-time
ranking, Tehran traffic-zone and odd-even checks, air quality, public transit
with fares. Coordinates are `lat,lng` (latitude first). Through a foreign
connection `ns_nearby` returns HTTP 403 (needs an Iranian proxy).

### License analysis

PolyForm Noncommercial **prohibits commercial use**. PlanChie is a commercial
product. Therefore:

- **Do not copy, redistribute, embed, or adapt its source code.**
- It may be read as a technical reference for *what Neshan's public data can
  answer* (e.g. transit, zone checks, air quality).
- Any reuse requires a separate commercial license from the author.

### Reuse decision

**Technical reference only — no code reused.** Its capability list informs the
provider interface design (`TransitProvider`, `TrafficProvider` are declared as
interfaces but have no live implementation because the official Neshan API
surface for them is not confirmed).

## Resource C — `https://li.neshan.org/mcp/`

The official Neshan MCP landing page (Persian). Findings:

- **Hosted HTTP mode** requires a key from the Neshan panel («دریافت کلید»);
  a **local mode** is also offered and the server code is open source.
- **Pricing:** «یک قیمت ثابت برای همه‌ی سرویس‌ها، با سقف تعداد فراخوانی» — a
  fixed price across services with a call cap. No numeric prices are shown on
  the landing page; it links to a pricing page.
- **Capabilities:** search/address, routing, logistics (TSP, distance/time
  matrices, VRP), isochrones, 24-hour traffic patterns (traffic zone, odd-even,
  motorcycle, Persian addresses), map matching, static maps, geospatial
  calculations.
- **SDKs:** Neshan offers web/Android/iOS map SDKs separately; the MCP page
  does not describe a browser integration.
- **Metering:** usage is metered by call count under the fixed-price plan.

### Reuse decision

**Not integrated.** MCP is an AI-agent interface, not a browser map SDK. The
product does not depend on MCP; the official REST API is called directly from
the server-side proxy. No account was created and no paid key was generated
(owner approval required).

## Summary matrix

| Resource | License | Reuse | Role in PlanChie |
|---|---|---|---|
| `SepehrGhr/Neshan-MCP-Server` | None (all rights reserved) | Reference only | Cost-governance & gateway design inspiration |
| `sepehr071/neshan-mcp` | PolyForm Noncommercial | Reference only | Capability inventory (transit, zones, air quality) |
| `li.neshan.org/mcp` | Commercial hosted service | Not used | Confirms official API capabilities & pricing model |
| Official Neshan REST API | Commercial (key required) | **Selected provider** | Search, geocode, reverse, routing, region |
| MapLibre GL JS | BSD-3-Clause | **Selected renderer** | Browser map rendering |
| OpenStreetMap tiles | ODbL data, tile usage policy | Not used in production | Evaluated only; public tile servers are not a commercial CDN |

## Features requiring official credentials

- Live map tiles (web-map key, domain-restricted).
- Place search, forward/reverse geocoding, routing, region (service key;
  Search and Region also need activation tickets).

## Features testable locally without paid credentials

- All pure request builders, response parsers, coordinate conversions, error
  mapping, provider registry, governance (budget/circuit breaker/usage), cache,
  and the fail-closed gate — covered by unit tests.
- The map component's unconfigured fallback and the admin panel's honest
  «پیکربندی‌نشده» state.
- Mock-provider tests (injected fake transport) — clearly labelled as mock,
  never reported as live connectivity.
