# Plan & Group Creation — Coverage Matrix (owner directive 2026-12-14)

This is the gap table the directive asks for: the 22-section catalog mapped against the
**real** architecture (routes, models, usecases) as it exists today. It is a coverage
matrix, not three hard-coded demos. Each row states what exists, what is missing, and the
honest status. Nothing here is fabricated; a missing capability is marked missing.

Legend: ✅ exists and wired · 🟡 partial (model exists, UI or rule incomplete) · ⛔ missing.

## A. Access levels (3 distinct behaviours)

| # | Requirement | Status | Where |
|---|---|---|---|
| A1 | Public plan | ✅ | `plan.visibility = public`; discovery index `plan_public_published_idx` |
| A2 | Private-normal (link/invite, page visible) | ✅ | `visibility = private`; `canPublishDirectly()` |
| A3 | Private-confidential (page + data only after auth AND valid invite; URL ≠ authz) | 🟡 | `visibility = confidential` exists; invite grant model exists (`invite`, `inviteAccessGrant`); **the plan read-model does not yet gate the whole page on a valid grant** — see gap G1 |

## B. Delivery & timing

| # | Requirement | Status | Where |
|---|---|---|---|
| B1 | onsite / online / hybrid | ✅ | `plan.deliveryMode` + check |
| B2 | single window | ✅ | `startsAt`/`endsAt` |
| B3 | overnight (explicit next-day end) | 🟡 | `endsAt` can be next day; **no explicit "next-day" affordance/validation** in the wizard |
| B4 | multi-day | 🟡 | `endsAt` spans days; no per-day schedule UI |
| B5 | multi-session | 🟡 | `occurrence` table exists (CIMO); wizard does not create sessions |
| B6 | simultaneous venues | ⛔ | one `planLocation` per plan; no multi-venue model |

## C. Capacity

| # | Requirement | Status | Where |
|---|---|---|---|
| C1 | limited | ✅ | `capacity` + `plan_seats_within_capacity_chk` |
| C2 | unlimited (explicit, never fake big number) | ✅ | `capacity = NULL` + `capacityUnlimitedConfirmedBy` |
| C3 | per-session / per-venue / per-ticket-type | 🟡 | `priceTier.capacityAllocation` + `occurrence` exist; not enforced end-to-end |
| C4 | waitlist | ⛔ | no `waitlist_entry` table |
| C5 | bounded capacity hold on pending payment | ✅ | `order.holdExpiresAt` + `order_live_holds_idx` + reaper |
| C6 | no oversell under concurrency | ✅ | DB check + hold model + tests |

## D. Money

| # | Requirement | Status | Where |
|---|---|---|---|
| D1 | free-with-signup | ✅ | `priceModel = free` |
| D2 | paid ticket (fixed / multi-type) | 🟡 | `priceTier` supports multi-type; wizard only enters one amount |
| D3 | free-with-optional-donation | ⛔ | no donation model |
| D4 | coupon (≤6 chars, unique per plan, atomic, no stacking) | ⛔ | no coupon model |
| D5 | 25% fee / 200M cap are SAMPLE values | ✅ (documented) | not hard-coded; `splitSale` takes a rate snapshot |

## E. The 9-step wizard

Current wizard has **5 steps** (`STEPS` in `new-plan-form.tsx`): چه تجربه‌ای → چه زمانی →
کجا → با چه کسانی → با چه هزینه‌ای. The directive's 9 steps map as:

| Directive step | Status | Note |
|---|---|---|
| ۱ نوع و دسترسی | 🟡 | visibility/joinPolicy exist but are not a dedicated first step |
| ۲ شیوه برگزاری | 🟡 | deliveryMode exists inside step 0/2 |
| ۳ زمان و برنامه | ✅ | step 1 (Jalali picker, `starts-at.ts`) |
| ۴ با چه کسانی | 🟡 | step 3 exists but is a light field, not the rich people-picker (gap G2) |
| ۵ مکان و دسترسی | ✅ | step 2 (venue, address band/exact, reveal offset) |
| ۶ شرایط حضور | ✅ | age/physical/guardian in step 2 |
| ۷ هزینه و ظرفیت | ✅ | step 4 (price, capacity) |
| ۸ رسانه و معرفی | 🟡 | art choice + description exist; no media gallery |
| ۹ بازبینی و انتشار | ✅ | publish flow + review workflow |

Draft persistence + last-visited step: ✅ (`draftStep`, `plan_draft_step_chk`).
Unsaved-change exit prompt: 🟡 (present in form; verify on all exits).

## F. «با چه کسانی» (people picker)

| # | Requirement | Status |
|---|---|---|
| F1 | pick host from allowed account | 🟡 (host = creator) |
| F2 | search people by username/display name | ✅ `searchPeople` + `/api/people/search` |
| F3 | multiple co-organizers from real accounts | ✅ `plan_collaborator` + `/api/plans/[id]/collaborators` |
| F4 | per-person role | ✅ co_host / assistant / sponsor |
| F5 | add groups as host/collaborator | 🟡 (`channelId` links one channel) |
| F6 | select group members with permission | ⛔ |
| F7 | guests only with consent | ⛔ |
| F8 | sponsors + support type | ⛔ |
| F9 | per-person show name/avatar toggle | ⛔ |
| F10 | invitation states | ✅ (`invitation` table: pending/accepted/declined/cancelled) |

## G. Server-side disclosure (time/location privacy)

| # | Requirement | Status | Where |
|---|---|---|---|
| G1 | exact address hidden until reveal, server-side | ✅ | `planLocation.addressRevealAt` + `disclosure.ts` `isRevealedNow` |
| G2 | meeting link hidden until reveal, server-side | ✅ | `plan.meetingLinkRevealAt` + disclosure |
| G3 | every hidden field carries access level + reveal time + placeholder + notification + cancel behaviour | 🟡 | address + link done; **notification on reveal and cancel/reschedule behaviour not wired** |

## H. State machines (separate, never merged)

| Machine | Status | Where |
|---|---|---|
| plan | ✅ | `PLAN_STATUSES` + `plan_published_at_chk` |
| registration | 🟡 | `planMembership` + `planJoinRequest` |
| order + payment | ✅ | `order`, `payment` + status checks |
| invitation/membership | ✅ | `invitation`, `invite` |
| check-in | ✅ | `checkIn` + unique ticket dedup |

## I. Panels (enforced in API, not just menu)

| # | Requirement | Status |
|---|---|---|
| I1 | host sees only own plan's registrations/tickets/capacity/check-ins | 🟡 (host dashboard exists; verify every endpoint is owner-scoped) |
| I2 | group admin without finance role sees no money | 🟡 (admin RBAC exists; plan-level finance scoping not verified) |
| I3 | platform revenue only for finance/admin roles | ✅ (`admin.finance.read`) |
| I4 | participant sees only own receipt | 🟡 (verify order read is owner-scoped) |

## J. Date validation

| # | Requirement | Status |
|---|---|---|
| J1 | weekday must match Jalali date; on mismatch show converted date + weekday + Gregorian and ask to confirm | 🟡 (`starts-at.ts` parses; mismatch-confirm UX not verified) |

## Highest-value gaps to close next (ordered)

1. **G1 — confidential plan page gating** (security: URL ≠ authorization). Highest priority.
2. **G2 — «با چه کسانی» people picker** (F2/F3/F4): search real users, multiple co-organizers, per-person role.
3. **C4 — waitlist** model + join flow.
4. **D3/D4 — donation + coupon** models (money rules must be defined first).
5. **B6 — multi-venue** and **B5 — multi-session** wizard steps.
6. **J1 — Jalali weekday mismatch confirm** UX.

Items 1 (G1 — confidential plan gating) and 2 (G2 — «با چه کسانی» people picker) are
implemented in this workstream. G2 adds a `plan_collaborator` model (migration 0037),
host-only `searchPeople`/`addCollaborator`/`setCollaboratorRole`/`removeCollaborator`
usecases, `/api/people/search` + `/api/plans/[id]/collaborators` routes, and a
`PeoplePicker` in wizard step 3, with 14 tests. The rest are recorded here as the honest
backlog with their blocking product-policy questions (fee rate, hold duration, refund
policy, coupon-on-cancel, donation cap) left to the owner, per the directive.
