# SR07 — بدون ماوس جستجو کنم

| | |
|---|---|
| **نقش** | عضو |
| **هدف** | بدون ماوس جستجو کنم |
| **وقتی** | نتایج پیشنهاد باز است |
| **آنگاه** | جهت‌ها، Enter، Escape، Tab و صفحه‌خوان را به کار می‌برم |
| **بررسی‌ها** | گزینه فعال، تعداد و فوکوس درست اعلام شوند؛ انتخاب بدون قصد کاربر ثبت‌نام یا عضویت نسازد |
| **برچسب‌ها** | `accessibility`, `ui` |

## What was built

**Pure keyboard rules** — `apps/web/src/lib/search-keyboard.ts`:

- `isNavKey` / `nextActiveIndex` — ArrowDown, ArrowUp, Home, End navigation with wrap-around; ArrowDown from nothing lands on the first option, ArrowUp from nothing lands on the last; an empty list never yields an active index.
- `activeOptionId` — maps the active index to the `suggestion-N` id for `aria-activedescendant`.
- `enterIntent` — Enter selects only when the popup is open with an active option; otherwise it submits the query.
- `escapeClosesPopup` / `tabClosesPopup` — Escape closes and returns focus to the input; Tab closes and lets focus move on, never selecting.
- `describeActiveOption` / `describeResultCount` — Persian live-region text («گزینه ۲ از ۳: …», «۱۲ نتیجه پیدا شد», «نتیجه‌ای پیدا نشد»).
- `selectionEffect` — selecting a suggestion is a plain `GET` navigation in a new tab (`mutates: false`); it never POSTs, never creates an account, and never joins a plan or group.

**Search card** — `apps/web/src/components/discover/search-card.tsx`:

- The combobox `onKeyDown` now uses the helpers: Escape closes + refocuses the input, Tab closes without selecting, navigation keys move the active option, Enter selects only when an option is active.
- A polite `role="status"` live region (`sr-only`) announces the active option and the result count as the user arrows through the list.
- Suggestion buttons, the «show all» tab switch, and the did-you-mean button now act on `onClick` (with `onMouseDown` only preventing blur), so keyboard Enter/Space reaches the same path as a pointer click.
- Selection remains a plain GET navigation — no signup or membership mutation.

## Verification

- `npx vitest run apps/web/src/lib/search-keyboard.test.ts` → **13 tests passed** (navigation, Enter/Escape/Tab, active id, announcements, selection effect).
- `npx vitest run` (full) → **132 files / 1394 tests passed** (34 pre-existing skips).
- `npx tsc -p apps/web --noEmit` → clean.
- `npx eslint` on all changed files → 0 errors, 0 warnings.
- `node scripts/audit-ui-text.mjs` → **466** (baseline unchanged).

## Notes

- The keyboard rules are pure and unit-tested; the component is a thin renderer over them.
- The live region is `aria-live="polite"` with `aria-atomic="true"` so screen readers announce the whole phrase on each change.
- No new dependency was added.

## Independent review — Pending
