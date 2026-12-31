/**
 * Admin bridge surface — the ONLY core entry point the web app's internal
 * admin API (`/api/internal/admin/*`) may import from.
 *
 * These reads cross per-user / per-host boundaries, so they are deliberately
 * NOT on the main `@planchie/core` barrel (which client bundles import). They
 * are reachable only through this server-only subpath, and every caller must
 * first pass the `ADMIN_SERVICE_TOKEN` guard in `lib/admin-bridge/auth.ts`.
 */
export { isDevNoDbMode } from "../dev-mode";

// Users (auth dev store)
export { devListUsers } from "../auth/dev-store";

// Plans (plan dev store)
export { devListAllPlans } from "../plan/dev-store";

// Groups / channels (channel dev store)
export { devListChannels } from "../channel/dev-store";

// Invitations + grants (admin readmodels)
export { listInvitesForAdmin, listGrantsForAdmin } from "../invite/admin-readmodel";

// Passport stamps (admin readmodel)
export { listPassportStampsForAdmin } from "../passport/admin-readmodel";

// Reputation ratings (dev store)
export { devListRatings } from "../reputation/dev-store";

// Overview snapshot (already on the admin barrel, re-exported for one import)
export { buildOverviewSnapshot } from "../admin/overview.readmodel";

// BI snapshot (task #28) — time-series, deltas, North Star, pipeline
export { buildBiSnapshot, normalizeBiDays } from "../admin/bi.readmodel";

// Plan editorial review (Phase 2, P2.1) — queue + review action
export { listPlanReviewQueue, reviewPlan } from "../plan/review-plan.usecase";
export type { ReviewAction, ReviewPlanContext } from "../plan/review-plan.usecase";

// User suspend / reactivate (Phase 2, P2.2)
export { suspendUser } from "../admin/user-suspend.usecase";

// Append-only admin action audit log (Phase 2, P2.3)
export { listAdminActions, recordAdminAction } from "../admin/audit.usecase";

// Double-entry ledger (Phase 3) — journal read + balance report for the finance UI
export { listEntries, accountBalanceReport } from "../ledger/ledger.usecase";
export type { LedgerEntryView } from "../ledger/ledger.usecase";
export { ACCOUNTS, ACCOUNT_MAP } from "../ledger/accounts";

// Fixture import pipeline (directive §4) — dry-run preview + idempotent apply
export {
  previewFixtureImport,
  applyFixtureImport,
  hasImportedFixtures,
  FIXTURE_SOURCE,
} from "../admin/fixture-import";
export type {
  FixtureImportReport,
  FixtureReportRow,
  FixtureOutcome,
  FixtureImportOptions,
} from "../admin/fixture-import";

// Admin plan management commands (directive §5/§6) — create/update/duplicate/
// archive/delete/restore/purge with optimistic concurrency + audit.
export {
  adminListPlans,
  adminListDeletedPlans,
  adminGetPlan,
  adminCreatePlan,
  adminUpdatePlan,
  adminDuplicatePlan,
  adminArchivePlan,
  adminDeletePlan,
  adminRestorePlan,
  adminPurgePlan,
  adminPlanImpact,
} from "../admin/plan-admin.usecase";
export type {
  AdminPlanRowView,
  AdminPlanDetailView,
  AdminPlanInput,
  AdminPlanContext,
  AdminPlanAction,
  AdminPlanImpact,
} from "../admin/plan-admin.usecase";

// Directive §5 — create-from-admin for users, groups, invitations, calendar.
export {
  adminCreateUser,
  adminCreateGroup,
  adminCreateInvite,
  adminCreateSession,
  devResetAdminCreateKeys,
} from "../admin/create-from-admin.usecase";
export type {
  AdminCreateContext,
  AdminUserCreateInput,
  AdminGroupCreateInput,
  AdminInviteCreateInput,
  AdminSessionCreateInput,
} from "../admin/create-from-admin.usecase";
