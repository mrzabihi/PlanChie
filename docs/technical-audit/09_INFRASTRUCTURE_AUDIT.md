# 09 — Infrastructure Audit

> Environments, deployment, CI/CD, TLS, containers, secrets, observability.

## 1. Current state

| Item | State | Evidence |
|---|---|---|
| CI | **Present** — GitHub Actions | `.github/workflows/ci.yml` |
| CI steps | install → typecheck → lint → security audit → dep audit → migrations → tests → build | `ci.yml` |
| Secret scan | **gitleaks** on full history | `ci.yml` `secret-scan` job |
| Postgres in CI | **Yes** — `postgres:16-alpine` service | `ci.yml` |
| Dockerfile | **None** | — |
| docker-compose | **Present** (local dev) | `docker-compose.yml` |
| Hosting | **Open Decision** (ADR-0001) | not chosen |
| TLS / HSTS | Not deployed | — |
| Monitoring / alerting | Not configured | — |
| Backups | Not configured | — |

## 2. Strengths

1. **CI is real and gated** — a failing typecheck/lint/test/build blocks merge.
2. **Secret scanning in CI** — gitleaks over full history.
3. **Dependency audit** — `pnpm audit:deps` (currently `continue-on-error`, see INF-2).
4. **Reproducible installs** — `pnpm install --frozen-lockfile`.

## 3. Findings

| ID | Finding | Severity | Evidence |
|---|---|---|---|
| INF-1 | **No deployment target chosen** — hosting is an open decision; no staging/prod env. | HIGH (for release) | ADR-0001 |
| INF-2 | **Dependency audit is non-blocking** (`continue-on-error: true`) — a HIGH CVE won't fail CI. | MEDIUM | `ci.yml` |
| INF-3 | **No Dockerfile** — deployment packaging undefined. | MEDIUM | — |
| INF-4 | **No monitoring/alerting** — no uptime, error-rate, or queue alerts. | HIGH (for ops) | — |
| INF-5 | **No backup/restore** — RPO/RTO undefined, restore untested. | HIGH (for ops) | — |
| INF-6 | **No TLS/HSTS** — not deployed yet. | (blocked on INF-1) | — |
| INF-7 | **No environment separation** — only local dev + CI. | MEDIUM | — |

## 4. Recommendations

1. **INF-1** — owner decision: choose hosting (recommend a single managed Node host + managed
   Postgres; no Kubernetes). Record as ADR.
2. **INF-2** — make `pnpm audit:deps` blocking for HIGH/CRITICAL.
3. **INF-3** — add a minimal multi-stage Dockerfile (non-root, pinned base) once hosting is chosen.
4. **INF-4** — add uptime + error-rate monitoring and alerts (see `MONITORING.md`).
5. **INF-5** — define RPO/RTO, schedule backups, **test a restore** (see `12_BACKUP_AND_RECOVERY_AUDIT.md`).
6. **INF-7** — define dev/staging/prod with separate credentials.

## 5. What must not regress

- CI gates (typecheck/lint/test/build/secret-scan).
- `--frozen-lockfile` installs.
- No secrets in CI logs.
