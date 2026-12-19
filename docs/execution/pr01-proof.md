# PR01 — «زندگی من» at a glance: proof

Story: «از «زندگی من» در یک نگاه کار بعدی را پیدا کنم» — given an incomplete
profile and two open invites, when the member opens «زندگی من», the name,
avatar, ONE completion action, the related invites, and the passport are
reachable without scrolling through a pile of options; settings has a single
entry point.

## What was built

- **One next completion action** — `apps/web/src/app/(product)/profile/completion-bar.tsx`,
  `apps/web/src/app/(product)/profile/completion-action.ts`
  - The completion contract (`packages/core/src/profile/completion.ts`) can
    report several missing fields. The bar now renders exactly ONE primary CTA
    for the first missing field (its server-side allow-listed deep link, e.g.
    `/profile?field=username#identity`) and only a count for the rest
    («۲ مورد دیگر»), instead of a wall of chips.
  - `nextCompletionAction(completion)` is a pure helper returning
    `{ label, route, remaining } | null`; the component consumes it.
  - Complete profiles keep the compact «پروفایل شما تکمیل است» badge.
  - Progress bar keeps `role="progressbar"` with `aria-valuenow` and a Persian
    label; the CTA is a real `<Link>` (keyboard + screen-reader friendly).
- **Open invites inline** — `apps/web/src/app/(product)/profile/page.tsx`
  - When the member has open invites, a «دعوت‌های باز» section lists up to 3
    rows (title, uses count, link to `/invite/[id]`) plus «همهٔ دعوت‌نامه‌ها» →
    `/invites`; more than 3 shows a count line. No invites → section omitted.
  - Data comes from the existing `listMyInvites(userId)` read model — real
    rows only, never fabricated.
- **Single settings entry** — `apps/web/src/app/(product)/profile/page.tsx`
  - The header keeps one gear link to `/settings`; the two duplicate privacy
    buttons in the «حریم خصوصی» section were removed and the copy now points
    to that single header entry.
  - Name, avatar, username, bio, location (IdentitySummary), the passport card,
    and the four stat cards remain at the top of the page.
- **Styles** — `apps/web/src/app/(product)/app.css`
  - `.pf-complete__next`, `.pf-complete__cta`, `.pf-complete__more` and the
    `.pf-invites*` block (surface card, RTL grid row, ellipsis title, subtle
    meta, hover state).
- **Tests** — `apps/web/src/app/(product)/profile/completion-action.test.ts`
  - 3 cases: complete → `null`; three missing → first field only with its
    deep link and `remaining: 2`; one missing → `remaining: 0`.

## Verification

- `npx tsc -b` — clean.
- `npx vitest run` — 107 files passed / 1 skipped; **1156 passed / 17 skipped**
  (+3 new PR01 tests).
- `npx eslint` on the changed files — 0 problems.
- `node scripts/audit-ui-text.mjs` — 484 violations, unchanged from baseline
  (no new Persian punctuation violations).
- `node docs/execution/gate.mjs` — `{ total: 45, claimedVerified: 0, pending: 45, issues: [] }`.
- Production builds (`NEXT_DIST_DIR=.next-build npx next build`) — web + admin
  green.

## Independent review

Pending — `review: "pending"`, `reviewer: ""`. Automated tests do not replace
the independent review required for profile/privacy surfaces; browser proof at
mobile + desktop is still to be captured.
