# Event Creation & Experience Engine — Gap Analysis

> Required first step of the "Event Creation & Experience Engine" spec (2026-12-13).
> This is an honest audit of what exists in the repo versus what the spec asks for.
> It does not claim work that was not done. Implementation follows in dependency order.

---

## 1. What already exists (verified in code)

### Data model (`packages/db/src/schema/`)
| Spec entity | Current state | Table |
|---|---|---|
| Event / Plan | ✅ exists | `plan` (plan.ts) |
| Occurrence (sessions) | ✅ exists | `occurrence` (occurrence.ts) |
| Join request / approval | ✅ exists | `planJoinRequest` (occurrence.ts) |
| Order | ✅ exists | `order` (commerce.ts) — occurrence-scoped, seat hold |
| Payment | ✅ exists | `payment` (commerce.ts) — refundedAmount tracked |
| Ticket | ✅ exists | `ticket` (commerce.ts) |
| Check-in | ✅ exists | `checkIn` (commerce.ts) |
| Invitation | ✅ exists | `invite`, `inviteAccessGrant` (invite.ts) |
| Passport stamp | ✅ exists | `passportStamp` (passport.ts) |
| Location | ✅ exists | `planLocation` (plan.ts) — addressBand, addressExact, addressRevealAt |
| Disclosure policy | ✅ exists | `disclosure` (disclosure.ts) — occurrence-scoped field reveal |
| Notifications | ✅ exists | `notification` (notification.ts) |

### Domain logic (`packages/core/src/`)
- Plan lifecycle state machine, editorial gate, atomic publish (`plan/`).
- 3-level visibility (public / private / confidential) — **added this session**.
- Online/hybrid meeting link + scheduled reveal — **added this session**.
- Exact-address reveal time — **added this session**.
- Age bounds, guardian flag, physical level — **added this session**.
- Pure disclosure helper `isRevealedNow` / `revealInstant` — **added this session**.
- Ticket issuance + HMAC QR credential + host-scoped check-in.
- Invitation grant/scope/cancel.
- In-app notifications + scheduler.

### UI (`apps/web/src/`)
- 5-step plan wizard with auto-save/resume, Jalali picker, disclosure fields.
- Plan detail page with server-side disclosure gating.
- Discover, map (Neshan), calendar, tickets, passport, groups, profile, admin.

---

## 2. What is MISSING (the real gaps)

### 2.1 Commerce — the largest gap
| Spec entity | Status | Notes |
|---|---|---|
| `discount_codes` / `discount_redemptions` | ❌ absent | No table, no usecase. Spec: max 6 chars, %/amount, cap, window, usage limit, concurrency-safe. |
| `donations` | ❌ absent | No table. Spec: independent of tickets, cap, supporter stamp after success. |
| `refunds` | ❌ partial | `payment.refundedAmount` exists; no refund workflow/table. |
| `inventory_holds` | ✅ partial | `order.holdExpiresAt` + seat reaper exist; no separate ledger table. |
| `commissions` / `settlements` | ❌ absent | No platform-fee calculation or settlement. |
| `gift_codes` | ❌ absent | No table. |
| `waitlist_entries` | ❌ absent | No table. |
| `ticket_types` (multi-type) | ❌ absent | Single price per plan today. |
| `event_sessions` (multi-session) | ❌ partial | `occurrence` exists but no per-session capacity/price. |
| `event_sponsors` | ❌ absent | No table. |
| `event_roles` (co-host, performer, sponsor…) | ❌ partial | Host model exists; no granular role table. |
| `event_locations` (multi-location) | ❌ partial | One location per plan today. |
| `event_routes` / `route_stops` | ❌ absent | No multi-stop routing. |
| `badges` / `badge_rules` | ❌ partial | Passport stamps exist; no configurable badge rules. |
| `event_rewards` / `reward_issuances` | ❌ absent | No reward engine. |
| `event_media` (gallery/video) | ❌ partial | Cover art exists; no multi-media gallery table. |
| `event_registration_questions` | ❌ absent | No custom registration questions. |

### 2.2 Payment infrastructure
- **No live payment gateway is wired.** The spec itself says: if payment infra is not active,
  do NOT fake the flow — state the limitation. This is the honest state: paid plans stay in
  draft (R5 gate); no checkout → gateway → webhook → ticket path is live.

### 2.3 Maps / routing
- Neshan MapLibre SDK is integrated (in-site map). ✅
- **External routing deep links (Google Maps URLs, Waze deep links) are NOT implemented.**
  These are genuinely implementable (pure URL schemes, no API key) and are a real gap.
- Multi-location / multi-stop routing: absent.

### 2.4 Notifications
- In-app + scheduler exist. Push/email/SMS providers are **not configured** — must be shown
  as "not ready", never faked.

---

## 3. What is genuinely implementable now (no external service, no faking)

These can be built for real, today, with tests:

1. **Discount codes** — pure domain logic + table + concurrency-safe redemption. No gateway needed
   to validate/apply a code; the *payment* it discounts is the part that stays gated.
2. **Donation intent + supporter stamp** — the stamp issuance rule can be built and tested; the
   actual charge stays gated behind payment.
3. **External routing deep links** — Google Maps URLs + Waze deep links are pure URL builders.
   Real, testable, no key.
4. **Multi-location model** — schema + usecase for N locations per plan with per-location access.
5. **Age/guardian/physical policy** — done this session; can extend physical conditions.
6. **Weekday/date consistency validation** — pure Jalali logic.
7. **Ticket-per-participant + independent QR** — largely exists; verify one-ticket-per-person.
8. **Badge/stamp rule engine** — pure rules over real events (check-in, donation, hosting).

## 4. What requires external services or owner decisions (do NOT fake)

- Live payment gateway + webhook + settlement (needs provider + keys).
- SMS / email / push delivery (needs provider + keys).
- Video transcoding / upload storage (needs storage + transcoder).
- Live streaming (spec says: only support a valid external link, never fake internal streaming).
- Commission base (before/after discount) — **open product decision** (spec §23).
- Capacity consumption timing (pending vs paid) — **open product decision**.

---

## 5. Recommended implementation order (dependency-first)

1. **Discount codes** (pure logic, table, tests) — highest value, no external dep.
2. **External routing deep links** (Google/Waze URL builders + tests) — real, small.
3. **Multi-location model** (schema + usecase) — unblocks scenarios 4 & 11.
4. **Donation intent + supporter stamp rule** (logic + tests; charge gated).
5. **Badge/stamp rule engine** (pure rules over real events).
6. **Weekday/date validation** in the wizard.
7. Payment/notifications/media — **blocked on owner decisions + provider keys**; report as such.

---

## 6. Open product decisions (from spec §23 — do not guess)

Recorded for the owner; each blocks a specific feature:

- Commission base: before or after discount?
- Gateway fee: who bears it?
- Discount code: single-use or multi-use? stackable?
- Capacity consumed at pending or at paid?
- Hold required for free tickets?
- Donation per-person or per-order?
- Supporter stamp after refund: revoked?
- Attendance reward tied to registration or check-in?
- Ticket transfer allowed?
- Secret event: is the title hidden too?
- Can host reveal address earlier?
- How many locations per ticket?
- Multi-session ticket structure?
- Onsite/online capacity shared or independent?
- What appears on a printed ticket?
- How is age-verification data stored?
- Location change requires re-confirmation?
- Memories public or private by default?
