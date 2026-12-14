# Branching & Environments

PlanChie uses a two-branch model that keeps **development** and **production**
separate. The split is enforced by branch protection and CI, not by convention
alone.

## Branches

| Branch | Role | Deploys to | Who merges into it |
|---|---|---|---|
| `main` | **Production.** Always releasable. | Production | Only from `develop` (release PR) |
| `develop` | **Integration / development.** Where features land first. | Staging / dev | Feature branches via PR |
| `feature/*`, `fix/*`, `chore/*` | Short-lived work branches. | — | Opened as PRs into `develop` |

```
feature/x ──PR──▶ develop ──release PR──▶ main ──tag──▶ PCH-Vx.y
```

## Rules

1. **Never push directly to `main`.** All changes reach `main` through a PR
   merged from `develop` (a *release PR*). This is the production gate.
2. **Feature work targets `develop`.** Open every feature/fix PR against
   `develop`, not `main`.
3. **Dev-only behaviour stays behind the dev gate.** Anything that must never
   run in production (the in-memory dev store, the fixed dev OTP, seed data)
   is guarded by `isDevAuthMode()` / `isDevNoDbMode()`, which are false whenever
   `NODE_ENV === "production"`. The branch split is a second layer, not the only
   one — production safety must not depend on which branch is deployed.
4. **Releases are versioned.** A release is a merge of `develop` into `main`
   followed by an annotated tag (`PCH-V1.0`, `PCH-V1.1`, …) and a PR description
   listing what shipped. Tags are immutable once pushed.
5. **CI runs on both branches.** `.github/workflows/ci.yml` runs the full gate
   (typecheck, lint, security audit, migrations, tests, build) on every push to
   `main` and `develop`, and on every pull request.

## Environment variables

The same code runs in every environment; behaviour is selected by env, never by
branch:

- `NODE_ENV=production` — disables every dev path (fail-closed).
- `AUTH_DEV_MODE=1` — opt-in to the in-memory dev store; ignored in production.
- `DEV_OTP_CODE` — the fixed dev OTP (default `405405`); ignored in production.

`.env*` files are git-ignored and never committed. Production secrets live only
in the deployment platform's secret store.

## Recommended GitHub settings

- Protect `main`: require a PR, require the `build` + `secret-scan` checks to
  pass, disallow direct pushes and force-pushes.
- Protect `develop`: require a PR and passing checks; allow maintainers to merge.
- Set `develop` as the default branch for new PRs if the team prefers
  integration-first (optional; `main` stays the production branch).
