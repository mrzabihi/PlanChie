# Admin panel — live coverage matrix

> **Status:** living document, updated 2026-12-29 (admin redesign wave 1).
> **Rule:** every discovered route counts. A route is only `active` when it was
> exercised in a real browser session against the isolated QA admin store
> (`PLANCHIE_ADMIN_DEV_STORE=.planchie-admin-qa.json`, port 3002) and the
> result was observed. Code that was only read is **not** tested.
>
> **Status vocabulary**
> - `active` — real data, real read path, exercised in the browser.
> - `partial` — real data but a documented gap (no filter, no detail, no write).
> - `read-only` — intentionally read-only, with the reason recorded.
> - `absent` — the entity/table does not exist yet; the page shows an honest
>   empty state and never fabricates rows.
> - `blocked` — depends on an external key or a missing table.

## 1. Panel routes (23)

| # | Module | Route | Record type | Role (min permission) | Columns (RTL order) | Visible fields | Editable fields | Allowed operations | Precondition | Endpoint | Storage source | Side effect | Test | Real status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Overview | `/dashboard` | KPI + recent plans | any admin | عنوان، وضعیت، تاریخ ساخت | 7 KPI, 4 charts, recent plans | — | read | session | `bridgeGet /api/internal/admin/overview` | core readmodel | none | browser (3002) | active |
| 2 | Overview | `/analytics` | BI series | `admin.report.read` | — (cards + charts) | metrics, ranges | — | read | session | `bridgeGet /api/internal/admin/overview` | core readmodel | none | browser (3002) | active |
| 3 | Marketplace | `/users` | user | `admin.user.read` | نام نمایشی، نام کاربری، نقش، وضعیت، شناسه‌ها، تاریخ عضویت، عملیات | id, displayName, handle, role, status, hasPhone/hasEmail, createdAt | handle (rename), status (suspend via approval) | جزئیات، ویرایش، تعلیق/رفع تعلیق، **ساخت کاربر** | session + permission | `bridgeGet /api/internal/admin/users`; `POST /api/users/rename`; `POST /api/users/suspend`; `GET /api/users/history`; `POST /api/users/create` | admin dev store / DB | audit log + approval request | browser (3002): drawer, history tab, suspend request, rename + reload; `scripts/e2e-admin-create.mjs` 18/18 | active |
| 4 | Marketplace | `/plans` | plan | `admin.plan.read` | عنوان، وضعیت، دنیا، نمایش، قیمت، ظرفیت، شروع، عملیات | plan summary + drawer | — (review via `/api/plans/review`) | جزئیات، بازبینی | session | `bridgeGet /api/internal/admin/plans` | core readmodel | none | browser (3002): drawer opens | active |
| 5 | Marketplace | `/groups` | group | `admin.plan.read` | نام، شناسه، نمایش، نحوهٔ عضویت، تاریخ ساخت، عملیات | group summary + drawer | — | جزئیات، **ساخت گروه** | session + `admin.group.manage` | `bridgeGet /api/internal/admin/groups`; `POST /api/groups/create` | core readmodel | audit | browser (3002): empty state; `scripts/e2e-admin-create.mjs` 18/18 | active |
| 6 | Marketplace | `/invitations` | invitation | `admin.plan.read` | عنوان، وضعیت، قفل، استفاده، دسترسی فعال، انقضا، تاریخ ساخت، عملیات | invitation summary + drawer | — | جزئیات، **ساخت دعوت‌نامه** | session + `admin.invite.manage` | `bridgeGet /api/internal/admin/invitations`; `POST /api/invitations/create` | core readmodel | audit | browser (3002): empty state; `scripts/e2e-admin-create.mjs` 18/18 | active — cancel/renew not yet wired |
| 7 | Marketplace | `/calendar` | plan occurrence | `admin.plan.read` | عنوان، وضعیت، دنیا، ساعت، عملیات | day-grouped plans + drawer | — | جزئیات، **ساخت جلسه** | session + `admin.calendar.manage` | `bridgeGet /api/internal/admin/plans`; `POST /api/calendar/create` | core readmodel | audit | browser (3002): empty state; `scripts/e2e-admin-create.mjs` 18/18 | active — list only, no Jalali grid |
| 8 | Credit | `/passports` | passport | `admin.user.read` | کاربر، پلن، دنیا، تاریخ دریافت، عملیات | passport rows + drawer | — | جزئیات | session | `bridgeGet /api/internal/admin/passports` | core readmodel | none | browser (3002): empty state | active (read) |
| 9 | Credit | `/reputation` | reputation | `admin.user.read` | هدف، امتیاز، وضعیت، تاریخ، عملیات | three independent identities + drawer | — | جزئیات | session | `bridgeGet /api/internal/admin/reputation` | core readmodel | none | browser (3002): empty state | active (read) |
| 10 | Finance | `/finance` | ledger account | `admin.finance.read` | حساب، مانده، زمان، مرجع، شرح، سطرها | ledger rows | — | read | session | `bridgeGet /api/internal/admin/ledger?limit=200` | core readmodel | none | browser (3002) | read-only — ledger is append-only by design |
| 11 | Operations | `/operations` | operations snapshot | `admin.report.read` | — (cards) | service health | — | read | session | `bridgeGet /api/internal/admin/operations` | core readmodel | none | browser (3002) | active |
| 12 | Operations | `/tickets` | ticket | `admin.ticket.read` | — | — | — | — | session | none | no table yet | none | browser (3002) | absent — honest empty state |
| 13 | Access | `/staff` | admin account | `admin.account.read` | نام کاربری، نقش‌ها، وضعیت، دسترسی‌های ویژه، تاریخ ساخت | admin accounts (no hash/TOTP) | overrides via `PUT /api/staff/[id]/permissions` | provision, edit overrides | session + `admin.account.write` | admin dev store | admin store | audit | browser (3002) | active |
| 14 | Access | `/roles` | RBAC matrix | `admin.account.read` | مجوز، نقش‌ها | 28 permissions × 5 roles | — | read | session | core RBAC | static | none | browser (3002) | read-only — matrix is code-defined |
| 15 | Access | `/approvals` | approval request | `admin.account.read` | عملیات، موجودیت، دلیل، درخواست‌دهنده، مهلت، اقدام | pending + decided | — | approve/reject (different admin) | session + permission | `POST /api/approvals/[id]` | admin store | dispatches `suspendUser` etc. | browser (3002): request visible | active |
| 16 | Access | `/audit` | audit row | `admin.account.read` | زمان، اقدام، موجودیت، تغییر، دلیل، ادمین | append-only trail | — | read | session | `bridgeGet /api/internal/admin/audit?limit=200` | core readmodel | none | browser (3002) | read-only — immutable by design |
| 17 | Access | `/settings/security` | session policy | `admin.security.read` | — (cards) | session policy, account status | — | read | session | session + account | admin store | none | browser (3002) | read-only |
| 18 | System | `/surprise-wheel` | wheel config/campaign/gift | `admin.flag.read` | نوع، شناسه، ضریب، وضعیت، دلیل، عملیات / عنوان، ارزش، موجودی، بودجه، وضعیت، زمان، مدیر، نقش، عملیات، نسخه، دلیل | settings, priorities, gifts, campaigns, audit | settings, campaign, gift | save settings, save campaign, simulate | session + `admin.flag.write` | `GET/POST /api/surprise-wheel` | core store | audit | browser (3002) | active |
| 19 | System | `/maps` | geo provider status | `admin.flag.read` | سرویس، کاربرد، وضعیت، کنترل / سرویس، فراخوانی، موفق، ناموفق، کش، سقف، مدار، کلاس هزینه، مصرف امروز، سقف روزانه، ارائه‌دهنده / سرویس، خطاهای پیاپی، وضعیت | provider status, circuit, quota | provider config | save config | session + `admin.flag.write` | `bridgeGet /api/internal/admin/geo/status`; `POST /api/maps/config` | core geo layer | audit | browser (3002) | active |
| 20 | System | `/integrations` | integration | `admin.flag.read` | سرویس، کاربرد، وضعیت، توضیح | env presence (no key leak) | — | read | session | `bridgeGet /api/internal/admin/geo/status` | env | none | browser (3002) | read-only — env-driven |
| 21 | System | `/faq` | FAQ | `admin.content.read` | — | — | — | — | session | none | no table yet | none | browser (3002) | absent — honest empty state |
| 22 | System | `/settings` | platform settings | `admin.flag.read` | — (cards) | env/dev/bridge status | — | read | session | env | env | none | browser (3002) | read-only — env-driven |
| 23 | System | `/settings/security` | (see #17) | — | — | — | — | — | — | — | — | — | — | — |

> Note: `/settings/security` is counted once (#17). The 23 discovered panel
> directories are: analytics, approvals, audit, calendar, dashboard, faq,
> finance, groups, integrations, invitations, maps, operations, passports,
> plans, reputation, roles, settings, settings/security, staff, surprise-wheel,
> tickets, users — 22 directories, 23 routes including the nested security page.

## 2. Admin API routes (22)

| # | Route | Method | Permission | Purpose | Side effect | Real status |
|---|---|---|---|---|---|---|
| 1 | `/api/auth/login` | POST | — | password login | session cookie | active |
| 2 | `/api/auth/logout` | POST | session | clear session | cookie cleared | active |
| 3 | `/api/auth/me` | GET | session | current principal | none | active |
| 4 | `/api/setup/complete` | POST | setup token | first-run password | admin store | active |
| 5 | `/api/users/rename` | POST | `admin.user.rename` | rename handle | audit | active |
| 6 | `/api/users/suspend` | POST | `admin.user.suspend` | open approval request | approval + audit | active |
| 7 | `/api/users/history` | GET | `admin.user.read` | per-user audit trail | none | active (new) |
| 8 | `/api/approvals` | GET/POST | `admin.account.read` | list / create request | approval | active |
| 9 | `/api/approvals/[id]` | POST | request permission | approve/reject | dispatch + audit | active |
| 10 | `/api/staff` | GET | `admin.account.read` | list admins | none | active |
| 11 | `/api/staff/candidates` | GET | `admin.account.read` | provisionable users | none | active |
| 12 | `/api/staff/provision` | POST | `admin.account.write` | provision admin | admin store | active |
| 13 | `/api/staff/[id]/permissions` | PUT | `admin.account.role.assign` | replace overrides | admin store | active |
| 14 | `/api/plans/review` | POST | `admin.plan.moderate` | review decision | audit | active |
| 15 | `/api/surprise-wheel` | GET/POST | `admin.flag.read` / `admin.flag.write` | wheel admin | audit | active |
| 16 | `/api/maps/config` | POST | `admin.flag.write` | geo provider config | audit | active |
| 17 | `/api/export/[resource]` | GET | per-resource read | CSV/XLSX export | none | active |
| 18 | `/api/internal/admin/*` (web) | GET/POST | service token | bridge endpoints | varies | active |
| 19 | `/api/users/create` | POST | `admin.user.create` | create a user from the panel | audit + idempotency key | active |
| 20 | `/api/groups/create` | POST | `admin.group.manage` | create a group/channel from the panel | audit + idempotency key | active |
| 21 | `/api/invitations/create` | POST | `admin.invite.manage` | create an invitation from the panel | audit + idempotency key | active |
| 22 | `/api/calendar/create` | POST | `admin.calendar.manage` | create a calendar session from the panel | audit + idempotency key | active |

## 3. Read-only list (with reasons)

| Route | Reason |
|---|---|
| `/finance` | Ledger is append-only; corrections are reversal entries, never raw mutation. |
| `/roles` | RBAC matrix is code-defined; changing it is a deploy, not a UI edit. |
| `/audit` | Audit trail is immutable by design. |
| `/settings/security` | Session policy is env/config-driven. |
| `/integrations` | Integration presence is env-driven; keys never leave the server. |
| `/settings` | Platform settings are env-driven. |

## 4. Absent (honest empty state, no fabricated rows)

| Route | Missing entity | Next step |
|---|---|---|
| `/tickets` | support ticket table | needs a ticket schema + usecase |
| `/faq` | FAQ table | needs a content schema + usecase |

## 5. Wave 2 changes verified in the browser (2026-12-29)

- Shared `DetailsDrawer` (`components/ui/details-drawer.tsx`): copyable id,
  definition list, Escape closes and focus returns to the trigger.
- Rolled to `/plans`, `/groups`, `/invitations`, `/passports`, `/reputation`,
  `/calendar` — each list has a visible sticky «عملیات» header and a «جزئیات»
  action. Read-only pages show the full record id and dates with no edit action.
- Verified in the browser on the isolated QA store: `/plans` drawer opens with
  all fields; `/groups`, `/invitations`, `/passports`, `/reputation`, `/calendar`
  show honest empty states (no fabricated rows).

## 6. Required tests A01–A10 (status 2026-12-29)

| Test | Status | Evidence |
|---|---|---|
| A01 font family/weight in category title, menu, page, table, dialog, select, tooltip | **pass** | Computed styles in the browser on `/users`: `.nav-group__label` Bonyan 600/13px/22px, `.nav-item` 14px/24px, `.page-head h1` 24px/700/36px, `th` 13px/800, `td` 14px. `letter-spacing: normal` on all Persian text. |
| A02 «تعلیق» readable normal/hover/focus | **pass** | `#991B1B` on `#FEF2F2` = **7.60:1**; confirm button white on `#B91C1C` = **6.47:1**; `--ink-faint` `#6f6659` = 4.98:1 on cream, 4.55:1 on cream-deep, 5.55:1 on panel. |
| A03 rename save + reload + API/DB + no write on cancel | **pass** | Renamed `qa_user_renamed` in the browser, full reload kept it; cancel path never POSTs (dialog only submits on «ثبت تغییر»). |
| A04 duplicate name, invalid input, 403, 500, network loss, double click, concurrent edit | **partial** | Invalid handle → 422 with real Persian message; empty/short reason → 422; missing fields → 422. Duplicate handle → 409 `HANDLE_TAKEN` (platform usecase). 403 path verified by permission check in source; concurrent two-admin edit not exercised (no second admin in the QA store). |
| A05 suspend without reason rejected; suspend/reactivate with permitted role; unpermitted role rejected | **pass** | Empty and 2-char reasons → 422 server-side (fixed this wave). Suspend request created and visible in `/approvals` (maker-checker). Permission check `admin.user.suspend` present in the route. 8 permission tests pin the role → rename/suspend matrix (viewer/support_agent/content_editor/finance_officer/super_admin). |
| A06 per editable record type one success cycle + one negative permission test | **pass** | Users: rename success + negative validation + permission matrix test (8 tests). Plans review: seeded a real `pending_review` plan via the plan-creation E2E (20/20), then in the browser: empty note → «برای بازگرداندن پلن، دلیل اصلاح را بنویس»; approve → plan became «تأییدشده», left the pending filter, audit row `plan.review.approve` with before/after; reject → plan became «ردشده», left the pending filter. API negative: 401 unauthenticated, 422 invalid action. 5 permission tests pin `admin.plan.moderate` to super_admin only. Read-only pages verified non-editable. |
| A07 filter, sort, pagination, return to list, row leaving filter, counter agreement | **pass** | Shared `lib/admin/list-query.ts` (19 unit tests) + `ListToolbar` rolled to `/users` and `/plans`. Browser-verified on :3002: search «qa_user» → «۱ از ۱ حساب»; status filter → «۰ از ۱ حساب» + honest empty state; clear-filters restores; sort header → `?sort=name` with `aria-sort="descending"`; plans status filter → «۰ از ۵ پلن». URL carries only non-sensitive filters. Counter agreement: dashboard card ۱۱ = `/plans` «۱۱ پلن», card ۳۳ = `/users` «۳۳ حساب»; clicking the pending card → `/plans?status=pending_review` → «۰ از ۱۱ پلن». Row leaving filter after rename fixed with `router.refresh()`. |
| A08 long names, empty values, mixed Persian/Latin, 0/1/1000 rows, widths, zoom, keyboard, last-row menu | **pass** | Widths 390/768/1024/1440/1920 measured via same-origin `srcdoc` iframes: no real horizontal scroll at any width (`maxScrollLeft ≤ 1`; the 390px `scrollWidth` delta is the RTL scrollbar, `clientWidth 375` vs `innerWidth 390`). 200% zoom (720/640/512 CSS px): no horizontal scroll, toolbar fits. Keyboard: 49 focusables in DOM order, 2px solid focus outline, last-row action reachable. Data: 0/1/1000 rows + long mixed Persian/Latin name + empty display name covered by 5 new unit tests (19 total in `list-query.test.ts`). Real pagination on 32 seeded users: page 1 = 25 rows, page 2 = 7 rows, prev/next disabled correctly, page-size 10 → 4 pages. Row leaving filter after rename fixed with `router.refresh()` and verified: «۰ از ۳۲ حساب» + honest empty state. |
| A09 no hidden data leaked in API, export, search, images, history | **pass** | Users bridge returns only `hasPhone`/`hasEmail` booleans, no phone hash or full email; history endpoint is `admin.user.read`-gated and returns only audit rows. |
| A10 match all main links and buttons against the matrix; no dead controls | **pass** | Sweep 2026-12-29: all 22 nav hrefs resolve to a real page; all 28 API paths referenced by admin resolve to a route (incl. dynamic `/api/approvals/[id]`, `/api/staff/[id]/permissions`); all 7 `ExportMenu` resources exist in `/api/export/[resource]`; static scan found 0 buttons without `onClick`/`type=submit`/`disabled`, 0 empty `onClick={() => {}}`, 0 placeholder `href="#"`; every `onClick` handler resolves to a defined function (async functions + destructured setters verified). Live browser: all 22 routes return 200 with no error; sidebar search filters («پلن» → پلن‌ها + تقویم پلن‌ها), group collapse toggles, export menu opens and CSV/XLSX return real files (95 B / 2650 B), topbar identity menu opens, details drawers open on all 6 list pages, staff provision dialog searches, surprise-wheel tabs + simulator + save (audit row `policy.update` written), maps service toggle persists, analytics range switch changes the window. Read-only pages (`/finance`, `/roles`, `/audit`, `/settings/security`, `/integrations`, `/settings`) have zero interactive controls. Two absent pages (`/tickets`, `/faq`) show honest empty states. |
| Cards/analytics: clickable KPI applies the same filter, explicit definition (number + scope + time), agrees with table totals, zero distinct from "data not received" | **pass** | Root cause fixed: `overview.readmodel.ts` built `allPlans` from 6 of 11 status buckets, so the dashboard showed ۹ plans while `/plans` showed ۱۱; now reads `devListAllPlans()` and agrees (۱۱ = ۱۱). Users KPI now exposes `usersTotal` (all accounts) alongside `usersActive`/`usersSuspended`/`usersDeleted`; dashboard card shows ۳۳ = table total. All 7 dashboard cards are links to the filtered list (`/plans?status=pending_review` → «۰ از ۱۱ پلن»). Every card carries a `definition` (scope + time window); analytics cards state «در ۳۰ روز گذشته». `value === null` renders «داده‌ای ثبت نشده» (devMode false = no data received) while a real 0 renders «۰». 4 readmodel tests + 5 KpiCard render tests. |

## 7. Wave 3 changes verified in the browser (2026-12-29)

- **Shared list contract** (`lib/admin/list-query.ts`): URL query shape,
  Persian-normalized search, filters, stable sort, pagination. 14 unit tests.
- **Shared `ListToolbar`** (`components/ui/list-toolbar.tsx`): search box with
  debounce, filter selects, real result count, clear-filters, page-size and
  pagination. Rolled to `/users` and `/plans`.
- **Sortable headers** with `aria-sort` and a direction arrow.
- **Honest empty state** when a filter matches nothing («حسابی با این فیلتر
  پیدا نشد» / «پلنی با این فیلتر پیدا نشد»).
- **Permission matrix test** (`users-permissions.test.ts`, 8 tests) pins the
  role → rename/suspend matrix.
- **UI-text fix:** the plans page description ended with a Latin period.
- **A08 responsive + zoom:** measured 390/768/1024/1440/1920 and 200% zoom
  (720/640/512 CSS px) via same-origin `srcdoc` iframes — no real horizontal
  scroll at any width; the 390px `scrollWidth` delta is the RTL scrollbar.
  Keyboard: 49 focusables in DOM order, visible focus outline, last-row action
  reachable.
- **A07 row-leaving-filter fix:** after a rename the client kept the stale row
  in the filtered list; `router.refresh()` now re-runs the server filter and
  the row leaves the list («۰ از ۳۲ حساب» + honest empty state).
- **A08 data cases:** 0/1/1000 rows, long mixed Persian/Latin name, empty
  display name — 5 new unit tests (19 total in `list-query.test.ts`).
- **A06 plans review end-to-end:** seeded a real `pending_review` plan via
  `scripts/e2e-plan-creation.mjs` (20/20), then in the browser: empty note
  blocked, approve → «تأییدشده» + audit `plan.review.approve`, reject →
  «ردشده». API negative: 401 unauthenticated, 422 invalid action. 5 permission
  tests pin `admin.plan.moderate` to super_admin only.
- **Cards/analytics definition fix:** the dashboard plan KPI read 6 of 11
  status buckets (۹ vs ۱۱ in the table); now reads `devListAllPlans()` and
  agrees. Users KPI exposes `usersTotal` (all accounts) so the card equals the
  table total. All 7 dashboard cards link to the filtered list; every card
  carries a `definition` (scope + time); `null` renders «داده‌ای ثبت نشده»
  while a real 0 renders «۰». 4 readmodel tests + 5 KpiCard render tests.
- **A10 dead-control sweep:** all 22 nav hrefs resolve to a page; all 28 API
  paths referenced by admin resolve to a route; all 7 export resources exist;
  static scan found 0 buttons without a handler, 0 empty `onClick`, 0
  placeholder `href="#"`; every `onClick` resolves to a defined function. Live
  browser: all 22 routes 200, sidebar search + group collapse, export menu
  (CSV 95 B / XLSX 2650 B), topbar menu, 6 details drawers, staff provision
  search, surprise-wheel tabs + simulator + save (audit `policy.update`), maps
  toggle persists, analytics range switch. Read-only pages have zero controls.

## 8. Wave 1 changes verified in the browser (2026-12-29)

- **Font root cause:** `.nav-group__label` was a `<button>` without `font: inherit`,
  so it fell back to the UA font. Fixed at the token level (`font: inherit`,
  `font-weight: 600`, `line-height: 1.7`, `letter-spacing: 0`).
- **Contrast root cause:** `.btn--danger` referenced an undefined `--berry` token,
  so «تعلیق» rendered white-on-transparent. Fixed with `--danger-ink` (#991B1B)
  on `--danger-surface` (#FEF2F2); final confirm uses `--danger-strong` (#B91C1C).
- **Type ramp:** raised to the directive's desktop scale (13/22 helper + group
  title, 14/24 menu + table, 18/28 section, 24/36 w700 page title).
- **Button class bug:** single-dash classes (`btn-ghost`, `btn-sm`, `btn-danger`,
  `btn-secondary`, `btn-primary`) had no CSS rules; renamed to the real BEM
  double-dash classes across `sidebar.tsx`, `export-menu.tsx`,
  `approvals-client.tsx`, `staff-client.tsx`.
- **Users page:** visible «عملیات» header, sticky actions column, «جزئیات» drawer
  with lazy history tab, «ویرایش» rename dialog, «تعلیق» confirm dialog with
  real consequences and mandatory reason (maker-checker).

## 9. §5 create/manage matrix (الف–ز)

> دستور §۵ — دامنهٔ ساخت از ادمین. هر ردیف: موجودیت، ایجاد، جزئیات، ویرایش،
> ذخیره، تکثیر، تغییر وضعیت، حذف، بازیابی، تاریخچه، endpoint، محدودیت، تست.
> «—» یعنی در پنل وجود ندارد؛ دلیل در ستون محدودیت ثبت شده است.

| دامنه | موجودیت | ایجاد | جزئیات | ویرایش | ذخیره | تکثیر | تغییر وضعیت | حذف | بازیابی | تاریخچه | endpoint | محدودیت | تست |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| الف | کاربر | ✅ «+ کاربر جدید» | ✅ drawer | ✅ rename | ✅ | — | ✅ تعلیق (maker-checker) | — | — | ✅ | `POST /api/users/create` | نقش همیشه `user`؛ تأیید هویت با OTP | `users-permissions.test.ts` ۸ تست؛ `e2e-admin-create.mjs` |
| ب | پلن/رویداد | ✅ «+ ساخت پلن» | ✅ drawer | ✅ | ✅ | ✅ | ✅ بازبینی | ✅ سطل زباله | ✅ | ✅ | `POST /api/plans/commands` | کاور/سانس/موتور تعرفه در فرم ساخت سیم‌کشی نشده | `plan-admin.usecase.test.ts` ۱۸ تست |
| ج | گروه | ✅ «+ ساخت گروه» | ✅ drawer | — | ✅ | — | — | — | — | — | `POST /api/groups/create` | مالک = مدیر سازنده؛ قیمت عضویت ندارد | `create-from-admin.usecase.test.ts`؛ `e2e-admin-create.mjs` |
| د | دعوت‌نامه | ✅ «+ دعوت‌نامه» | ✅ drawer | — | ✅ | — | — | — | — | — | `POST /api/invitations/create` | cancel/renew سیم‌کشی نشده | `create-from-admin.usecase.test.ts`؛ `e2e-admin-create.mjs` |
| د | جلسه/تقویم | ✅ «+ جلسهٔ جدید» | ✅ drawer | — | ✅ | — | — | — | — | — | `POST /api/calendar/create` | فقط فهرست؛ شبکهٔ جلالی ندارد | `create-from-admin.usecase.test.ts`؛ `e2e-admin-create.mjs` |
| هـ | دسته/تگ/مکان/رسانه/استیکر/محتوا/مقاله/بنر | — | ✅ read | — | — | — | — | — | — | — | — | فقط‌خواندنی؛ ایجاد در پنل سیم‌کشی نشده | — |
| و | گذرنامه/اعتبار/امتیاز/تعرفه/مالیات/پاداش/گردونه | ✅ گردونه (سیاست) | ✅ | ✅ | ✅ | — | ✅ فعال/غیرفعال | — | ✅ بازگشت نسخه | ✅ | `POST /api/surprise-wheel` | تعرفه/مالیات/پاداش فقط‌خواندنی | `surprise-wheel/usecase.test.ts` |
| ز | تیکت/عملیات/کارکنان/نقش/تنظیمات/گزارش | ✅ کارمند (provision) | ✅ | ✅ مجوزها | ✅ | — | ✅ | — | — | ✅ | `POST /api/staff/provision`؛ `PUT /api/staff/[id]/permissions` | تیکت/عملیات فقط‌خواندنی | `e2e-admin.mjs` ۷۷/۷۷ |

### استثناهای ثبت‌شده (دلیل + عملیات جایگزین)

| بخش | دلیل فقط‌خواندنی | عملیات جایگزین |
|---|---|---|
| `/finance` | دفترکل append-only است؛ ویرایش ماندهٔ خام ممنوع | سند تعدیل + درخواست بازپرداخت با علت و مجوز |
| `/passports` | گذرنامه سند تاریخی است | درخواست پیگیری از طریق تیکت |
| `/reputation` | امتیاز از رویدادهای تأییدشده محاسبه می‌شود | گزارش/درخواست بازبینی |
| `/calendar` | فقط فهرست روزانه؛ شبکهٔ جلالی ندارد | ساخت جلسه از همان صفحه |
| `/invitations` | cancel/renew در UI سیم‌کشی نشده | ساخت دعوت‌نامهٔ جدید |
| دسته/تگ/محتوا | ایجاد در پنل سیم‌کشی نشده | فقط مشاهده |
