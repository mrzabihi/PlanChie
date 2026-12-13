# 10 — Performance Audit

> Database queries, frontend metrics, backend latency. Measurements are from the test suite and
> static analysis; no production load test was run (no production environment exists).

## 1. Database

| Item | State | Evidence |
|---|---|---|
| N+1 queries | Not systematically audited; read-models batch where written | `*/readmodel.ts` |
| Indexes | 29 unique + FK indexes; no slow-query log available (no prod DB) | migrations |
| Pagination | Present on list routes; caps not uniform | API-5 |
| Connection pooling | Drizzle + `postgres` driver; pool config not tuned | `packages/db` |

**Gap:** no query-plan analysis possible without a populated DB. → run `EXPLAIN` in staging.

## 2. Frontend

| Item | State |
|---|---|
| Rendering | Server-first (RSC) — minimal client JS |
| Images | `unoptimized: true` (alpha-preserving); assets hand-optimized |
| Fonts | Dana + Vazirmatn (self-hosted) |
| Bundle budget | **None in CI** (FE-6) |
| LCP/INP/CLS | Not measured in CI |

**Gap:** no Lighthouse/Core Web Vitals gate. → add to CI (FE-6).

## 3. Backend

| Item | State |
|---|---|
| API latency | Not measured (no prod) |
| Error rate | Not measured |
| External provider latency | Neshan/Open-Meteo — no timeout budget documented |

## 4. Findings

| ID | Finding | Severity |
|---|---|---|
| PERF-1 | No performance budget or CWV gate in CI | MEDIUM |
| PERF-2 | No query-plan review against representative data | MEDIUM |
| PERF-3 | External provider calls lack a documented timeout/retry budget | MEDIUM |
| PERF-4 | No load test for concurrent purchase/redemption/check-in | HIGH (for launch) |

## 5. Recommendations

1. **PERF-1** — add Lighthouse CI with budgets (LCP < 2.5s, CLS < 0.1, INP < 200ms).
2. **PERF-2** — run `EXPLAIN ANALYZE` on the top 10 queries in staging.
3. **PERF-3** — wrap external calls with a timeout + bounded retry + fallback.
4. **PERF-4** — add a concurrency test (k6 or a Node harness) for the money paths.

## 6. Note

No performance claim is made here. "Scalable" is **UNVERIFIED** until measured under load.
