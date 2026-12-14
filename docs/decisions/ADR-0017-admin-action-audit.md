# ADR-0017 — Append-only admin action audit log

- **Status:** Accepted
- **Date:** 2026-12-14
- **Context:** Admin Phase 2 (P2.3)

## Context

The admin panel performs state-changing actions (plan review, user suspend,
role assignment, approval decisions, and — in Phase 3 — money/membership
effects). The engineering constitution requires an audit trail for every
sensitive operation, and the operational work order requires that no task be
considered complete without reviewable evidence. The existing
`admin_security_event` table records **authentication lifecycle** (login,
logout, MFA, lockout) — it is not a business-action trail.

## Decision

Add a dedicated, **append-only** `admin_action_log` table and a core module
(`packages/core/src/admin/audit.usecase.ts`) that exposes exactly two
operations:

- `recordAdminAction(input)` — insert one immutable row (who, action, entity,
  before/after snapshots, reason, optional approval id, salted IP hash).
- `listAdminActions(filter?)` — read, newest first.

There is deliberately **no update or delete function**. A trail that can be
edited is not a trail.

### Schema

`admin_action_log(id, admin_id, action, entity_type, entity_id, before, after,
reason, approval_id, ip_hash, created_at)` with indexes on `admin_id`,
`(entity_type, entity_id)`, `created_at`, and `action`. `admin_id` and
`approval_id` are `ON DELETE SET NULL` so the trail survives account/approval
cleanup without losing the row.

### Write ordering

Callers record the action **before** applying the effect (write-ahead). An
audit-write failure is treated as fatal for the action, so an effect can never
land without its trail row.

### Production grant

The application DB role should be granted **INSERT + SELECT only** on
`admin_action_log` (no UPDATE/DELETE), enforced at the database layer as the
final backstop against tampering.

## Consequences

- Every sensitive admin action has a reviewable, immutable record.
- The trail is queryable by entity, admin, and action for investigations.
- Phase 3 ledger/settlement effects must call `recordAdminAction` alongside
  their writes.
- The dev store mirrors the same shape (`DevAdminActionLog`) so tests and local
  runs exercise the identical contract.
