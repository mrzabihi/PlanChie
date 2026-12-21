# SE02 — از افشای کلید جلوگیری کنم

| | |
|---|---|
| **نقش** | مسئول امنیت |
| **هدف** | از افشای کلید جلوگیری کنم |
| **وقتی** | یک کلید جعلی علامت‌گذاری‌شده در فیکسچر موقت قرار می‌گیرد |
| **آنگاه** | اسکن بازهٔ Git، خروجی بیلد و فایل عمومی آن را می‌گیرد و بیلد آزمایشی متوقف می‌شود؛ سپس اسکن واقعی بدون چاپ مقدار اجرا می‌شود |
| **بررسی‌ها** | `security`, `ci` |

## What was built

**Secret scanner** — `scripts/scan-secrets.mjs`:

- Scans four surfaces: every tracked file (`git ls-files`), a Git range (added lines only via `git diff --unified=0`), build output (`.next-build`, `.next`, `apps/web/.next-build`, `apps/admin/.next-build`), and public files (`apps/web/public`, `apps/admin/public`).
- Strong provider shapes: private-key blocks, OpenAI-style `sk-…`, AWS `AKIA…`, GitHub `ghp_…` / `github_pat_…`, Slack `xox…`, Google `AIza…`, Stripe `sk_live_…`.
- Generic rule: a secret-named field (`secret|password|api_key|token`) assigned a long literal — skipped in test files and `scripts/e2e-*` so fake fixtures stay allowed.
- **Never prints the matched value** — only `file:line  rule-id` — so a finding can be triaged without re-leaking the secret into CI logs.
- Exit code **1** on any finding (stops the build/CI step), **0** when clean.
- Modes: default (tracked + public + build), `--range <a..b>`, `--build`, `--public`, `--path <dir>`, `--json`.
- Exports `scanLine`, `parseUnifiedDiff`, `scanDirectory`, `scanTracked`, `scanGitRange`, `isTestLike` for unit testing.

**Wiring**:

- `package.json`: `audit:secrets` (`node scripts/scan-secrets.mjs`) and `audit:secrets:range`; `verify` now runs `audit:secrets` after `audit:security`.
- `.github/workflows/ci.yml`: a `Secret scan (tracked + public + build)` step before the dependency audit, and a `Secret scan (build output)` step after `pnpm build` — a leaked key fails the build job.
- `vitest.config.ts`: includes `scripts/**/*.test.ts` so the scanner tests run in the suite.

**SE02 test suite** — `scripts/scan-secrets.test.ts` (11 tests):

- A fake key built at runtime (never a literal in the file) in a temp public file → detected, exit 1.
- A fake key in temp build output → detected, exit 1.
- A fake key added in a temp Git repo range (`HEAD~1..HEAD`) → detected on the added line, exit 1.
- Text and JSON output never contain the matched value; the finding names `leak.ts:1`.
- After cleanup the real repository scan is clean and exits 0.
- Rule tests: strong shape detection without returning the value; generic rule skipped in test-like files; `isTestLike` classification; unified-diff added-line parsing with new line numbers; private-key block detection; `scanTracked()` returns no findings on the real repo.

## Verification

- `npx vitest run scripts/scan-secrets.test.ts` → **11 tests passed**.
- `npx vitest run` (full) → **137 files / 1443 tests passed** (34 pre-existing skips).
- `node scripts/scan-secrets.mjs` → `✓ No secrets detected.` (exit 0).
- `node scripts/scan-secrets.mjs --build` / `--public` / `--range HEAD~1..HEAD` → clean (exit 0).
- `npx tsc -b` and `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint scripts/scan-secrets.mjs scripts/scan-secrets.test.ts` → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).
- `node scripts/audit-security.mjs` → passed.
- `node docs/execution/gate.mjs` → clean (`{total:45, claimedVerified:0, pending:45, issues:[]}`).

## Notes

- The scanner is a guardrail alongside gitleaks (the existing `secret-scan` CI job); it adds local/CI coverage of build output and public files, which gitleaks does not inspect.
- The generic rule is intentionally skipped for test files and e2e scripts because they legitimately hold fake credentials; strong provider shapes are still flagged everywhere.
- No secret values were printed during development or testing; the test fixture builds its fake key at runtime.

## Independent review — Pending
