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

## Enforcement

### Native branch protection — blocked on the free plan

GitHub **branch protection** and **repository rulesets** both require a paid
plan (Pro/Team/Enterprise) for **private** repositories. On the current free
private repo, both APIs return:

> `403 Upgrade to GitHub Pro or make this repository public to enable this feature.`

So the native "require PR / block force-push / require checks" settings cannot
be enabled without either upgrading the plan or making the repo public. Both are
owner decisions (cost / visibility) and are not made automatically.

### Free substitute — the branch guard workflow

`.github/workflows/branch-guard.yml` enforces the core rule server-side on every
push to `main`: the push **fails** unless `HEAD` is a merge commit that contains
`develop`. A direct commit to `main`, or a merge from any branch other than
`develop`, turns into a red check on the commit (visible on the PR and in the
Actions tab). It does not block the push itself — only native protection can —
but it makes a policy violation impossible to miss.

### If the plan is upgraded (or the repo goes public)

Enable native protection on both branches:

- `main`: require a PR, require the `build` + `secret-scan` checks, disallow
  direct pushes and force-pushes, disallow deletion.
- `develop`: require a PR and passing checks; allow maintainers to merge.

The exact API payload is in the project history; the settings above are the
intent.
