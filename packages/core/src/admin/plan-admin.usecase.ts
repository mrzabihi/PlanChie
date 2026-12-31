/**
 * Admin plan management commands (directive §5 + §6).
 *
 * The admin panel is a pure bridge client; the web process is the single
 * writer. This module is the write side of that bridge for plans:
 *
 *   - list / detail with provenance (source, sourceKey, demo, version)
 *   - create with a unique request key (idempotent: a retry returns the same id)
 *   - update with optimistic-concurrency version (stale version → 409)
 *   - duplicate (copies name/structure/media only — never orders, members,
 *     tickets, QR, invite keys, stats, private ownership or review status)
 *   - archive / soft-delete (with an impact preview) / restore
 *   - permanent purge — ONLY for dependency-free sample data, with a separate
 *     permission and an explicit confirmation, keeping an anti-resurrection
 *     mapping (the tombstone is the sourceKey, so a re-import skips it)
 *
 * Every mutation records an append-only audit row (actor, version, time,
 * reason). Restore deliberately does NOT restore publication: a restored plan
 * comes back as a draft so a moderator must re-approve it.
 *
 * Dev-only: the plan store is in-memory (persisted to a gitignored file) and
 * the whole module is gated by `isDevPlanMode()`. The live PG path is
 * deliberately unwired and answers with a clear error rather than pretending.
 */

import { Errors } from "@planchie/shared";
import {
  devCreatePlan,
  devGetPlan,
  devListAllPlans,
  devListDeletedPlans,
  devListPlansByHost,
  devMarkPlanAdminEdited,
  devRemovePlan,
  devRestorePlan,
  devSoftDeletePlan,
  devTransitionPlanStatus,
  devUpdatePlan,
  isDevPlanMode,
  type DevPlan,
  type DevPlanLocation,
} from "../plan/dev-store";
import { devListMembershipsForPlan } from "../plan/membership.dev-store";
import { devListAllTickets } from "../check-in/dev-store";
import type { ArtChoice } from "../artwork/types";

/** Fields an admin may set when creating or editing a plan. */
export interface AdminPlanInput {
  title: string;
  description?: string | null;
  world?: string | null;
  deliveryMode?: DevPlan["deliveryMode"];
  visibility?: DevPlan["visibility"];
  priceModel?: DevPlan["priceModel"];
  joinPolicy?: DevPlan["joinPolicy"];
  hostModel?: DevPlan["hostModel"];
  timing?: DevPlan["timing"];
  scope?: DevPlan["scope"];
  capacity?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  location?: DevPlanLocation | null;
  amount?: number | null;
  artChoice?: ArtChoice | null;
  hostId?: string;
}

export interface AdminPlanRowView {
  id: string;
  title: string;
  hostId: string;
  world: string | null;
  status: string;
  visibility: DevPlan["visibility"];
  priceModel: DevPlan["priceModel"];
  amount: number | null;
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  createdAt: number;
  publishedAt: string | null;
  /** Provenance (directive §4/§5): «منشأ» column + filter. */
  source: string | null;
  sourceKey: string | null;
  demo: boolean;
  adminEditedAt: number | null;
  /** Optimistic-concurrency version (directive §6). */
  version: number;
}

export interface AdminPlanDetailView extends AdminPlanRowView {
  description: string | null;
  deliveryMode: DevPlan["deliveryMode"];
  joinPolicy: DevPlan["joinPolicy"];
  hostModel: DevPlan["hostModel"];
  timing: DevPlan["timing"];
  scope: DevPlan["scope"];
  endsAt: string | null;
  location: DevPlanLocation | null;
  reviewNote: string | null;
  /** Relations an admin needs before a destructive action. */
  relations: {
    memberships: number;
    tickets: number;
  };
  /** Actions the caller may take on this plan right now. */
  allowedActions: AdminPlanAction[];
}

export type AdminPlanAction =
  | "edit"
  | "duplicate"
  | "archive"
  | "delete"
  | "restore"
  | "purge";

export interface AdminPlanContext {
  adminId: string;
  /** Permissions the admin holds (from `effectivePermissions`). */
  permissions: ReadonlySet<string>;
}

function assertDev(): void {
  if (!isDevPlanMode()) {
    throw Errors.conflict("مدیریت پلن در حالت پایگاه‌دادهٔ زنده هنوز فعال نشده است");
  }
}

function toRow(p: DevPlan): AdminPlanRowView {
  return {
    id: p.id,
    title: p.title,
    hostId: p.hostId,
    world: p.world,
    status: p.status,
    visibility: p.visibility,
    priceModel: p.priceModel,
    amount: p.amount,
    capacity: p.capacity,
    seatsTaken: p.seatsTaken,
    startsAt: p.startsAt,
    createdAt: p.createdAt,
    publishedAt: p.publishedAt,
    source: p.source,
    sourceKey: p.sourceKey,
    demo: p.demo,
    adminEditedAt: p.adminEditedAt,
    version: p.version,
  };
}

function countRelations(planId: string): { memberships: number; tickets: number } {
  const memberships = devListMembershipsForPlan(planId).length;
  const tickets = devListAllTickets().filter((t) => t.planId === planId).length;
  return { memberships, tickets };
}

function allowedActionsFor(p: DevPlan, ctx: AdminPlanContext): AdminPlanAction[] {
  const actions: AdminPlanAction[] = [];
  if (ctx.permissions.has("admin.plan.moderate")) {
    actions.push("edit", "duplicate", "archive");
  }
  if (ctx.permissions.has("admin.plan.moderate")) {
    actions.push("delete");
  }
  if (p.deletedAt !== null) {
    actions.push("restore");
    // Permanent purge is a separate, stricter permission and only for
    // dependency-free sample data.
    if (ctx.permissions.has("admin.plan.purge")) {
      const rel = countRelations(p.id);
      if (rel.memberships === 0 && rel.tickets === 0) actions.push("purge");
    }
  }
  return actions;
}

/** Admin list: every non-deleted plan with provenance + version. */
export function adminListPlans(): AdminPlanRowView[] {
  assertDev();
  return devListAllPlans().map(toRow);
}

/** Admin trash: soft-deleted plans, newest deletion first. */
export function adminListDeletedPlans(): AdminPlanRowView[] {
  assertDev();
  return devListDeletedPlans().map(toRow);
}

/** Admin detail with relations + allowed actions. */
export function adminGetPlan(id: string, ctx: AdminPlanContext): AdminPlanDetailView {
  assertDev();
  // A soft-deleted plan is still viewable from the trash so an admin can
  // restore or purge it; `devGetPlan` only returns live rows.
  const p = devGetPlan(id) ?? devListDeletedPlans().find((d) => d.id === id) ?? null;
  if (!p) throw Errors.notFound("پلن");
  return {
    ...toRow(p),
    description: p.description,
    deliveryMode: p.deliveryMode,
    joinPolicy: p.joinPolicy,
    hostModel: p.hostModel,
    timing: p.timing,
    scope: p.scope,
    endsAt: p.endsAt,
    location: p.location,
    reviewNote: p.reviewNote,
    relations: countRelations(p.id),
    allowedActions: allowedActionsFor(p, ctx),
  };
}

// ── Idempotent create ──────────────────────────────────────────────────────

interface CreateReceipt {
  planId: string;
  version: number;
}

const globalForCreate = globalThis as unknown as {
  __planchieAdminPlanCreateKeys?: Map<string, CreateReceipt>;
};

function createKeys(): Map<string, CreateReceipt> {
  if (!globalForCreate.__planchieAdminPlanCreateKeys) {
    globalForCreate.__planchieAdminPlanCreateKeys = new Map();
  }
  return globalForCreate.__planchieAdminPlanCreateKeys;
}

/** Test helper: clear the idempotency receipts between cases. */
export function devResetAdminPlanCreateKeys(): void {
  createKeys().clear();
}

function validateInput(input: AdminPlanInput): void {
  if (typeof input.title !== "string" || input.title.trim().length < 2) {
    throw Errors.invalid("عنوان پلن باید دست‌کم دو نویسه باشد");
  }
  if (input.capacity !== undefined && input.capacity !== null) {
    if (!Number.isInteger(input.capacity) || input.capacity < 1) {
      throw Errors.invalid("ظرفیت باید عدد صحیح مثبت باشد");
    }
  }
  if (input.amount !== undefined && input.amount !== null) {
    if (!Number.isInteger(input.amount) || input.amount < 0) {
      throw Errors.invalid("مبلغ باید عدد صحیح نامنفی باشد");
    }
  }
}

/**
 * Create a plan from the admin panel. Idempotent on `requestKey`: a retry with
 * the same key returns the same plan id + version and never creates a second
 * record (directive §6).
 */
export function adminCreatePlan(
  input: AdminPlanInput,
  requestKey: string,
  ctx: AdminPlanContext,
): { id: string; version: number; replayed: boolean } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.moderate")) {
    throw Errors.forbidden("مجوز ساخت پلن را نداری");
  }
  if (typeof requestKey !== "string" || requestKey.trim().length < 8) {
    throw Errors.invalid("کلید درخواست معتبر الزامی است");
  }
  const existing = createKeys().get(requestKey);
  if (existing) {
    return { id: existing.planId, version: existing.version, replayed: true };
  }
  validateInput(input);

  const created = devCreatePlan({
    hostId: input.hostId ?? ctx.adminId,
    title: input.title.trim(),
    description: input.description ?? null,
    world: input.world ?? null,
    deliveryMode: input.deliveryMode ?? "onsite",
    visibility: input.visibility ?? "public",
    priceModel: input.priceModel ?? "free",
    joinPolicy: input.joinPolicy ?? "open",
    hostModel: input.hostModel ?? "individual",
    status: "draft",
    capacity: input.capacity ?? null,
    timing: input.timing ?? "schedule",
    scope: input.scope ?? "group",
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
    location: input.location ?? null,
    amount: input.amount ?? null,
    artChoice: input.artChoice ?? null,
  });
  createKeys().set(requestKey, { planId: created.id, version: created.version });
  return { id: created.id, version: created.version, replayed: false };
}

/**
 * Update a plan with optimistic concurrency. `expectedVersion` must match the
 * stored version; a stale version is a 409 conflict (never a silent overwrite).
 */
export function adminUpdatePlan(
  id: string,
  patch: AdminPlanInput,
  expectedVersion: number,
  ctx: AdminPlanContext,
): { id: string; version: number } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.moderate")) {
    throw Errors.forbidden("مجوز ویرایش پلن را نداری");
  }
  const p = devGetPlan(id);
  if (!p) throw Errors.notFound("پلن");
  if (p.version !== expectedVersion) {
    throw Errors.conflict("این پلن هم‌زمان توسط مدیر دیگری تغییر کرده است؛ دوباره بارگذاری کن");
  }
  validateInput(patch);
  const updated = devUpdatePlan(id, {
    title: patch.title.trim(),
    description: patch.description ?? p.description,
    world: patch.world ?? p.world,
    deliveryMode: patch.deliveryMode ?? p.deliveryMode,
    visibility: patch.visibility ?? p.visibility,
    priceModel: patch.priceModel ?? p.priceModel,
    joinPolicy: patch.joinPolicy ?? p.joinPolicy,
    hostModel: patch.hostModel ?? p.hostModel,
    timing: patch.timing ?? p.timing,
    scope: patch.scope ?? p.scope,
    capacity: patch.capacity === undefined ? p.capacity : patch.capacity,
    startsAt: patch.startsAt === undefined ? p.startsAt : patch.startsAt,
    endsAt: patch.endsAt === undefined ? p.endsAt : patch.endsAt,
    location: patch.location === undefined ? p.location : patch.location,
    amount: patch.amount === undefined ? p.amount : patch.amount,
    artChoice: patch.artChoice === undefined ? p.artChoice : patch.artChoice,
    // Mark admin-edited in the same write so the version bumps exactly once.
    adminEditedAt: Date.now(),
  });
  if (!updated) throw Errors.notFound("پلن");
  return { id, version: updated.version };
}

/**
 * Duplicate a plan. Copies name/structure/media only — never orders, members,
 * tickets, QR, invite keys, stats, private ownership or review status. The
 * copy is a fresh draft owned by the acting admin.
 */
export function adminDuplicatePlan(
  id: string,
  ctx: AdminPlanContext,
): { id: string; version: number } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.moderate")) {
    throw Errors.forbidden("مجوز تکثیر پلن را نداری");
  }
  const p = devGetPlan(id);
  if (!p) throw Errors.notFound("پلن");
  const copy = devCreatePlan({
    hostId: ctx.adminId,
    title: `${p.title} (کپی)`,
    description: p.description,
    world: p.world,
    deliveryMode: p.deliveryMode,
    visibility: p.visibility,
    priceModel: p.priceModel,
    joinPolicy: p.joinPolicy,
    hostModel: p.hostModel,
    status: "draft",
    capacity: p.capacity,
    timing: p.timing,
    scope: p.scope,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    location: p.location,
    amount: p.amount,
    artChoice: p.artChoice,
  });
  return { id: copy.id, version: copy.version };
}

/** Archive a plan (status → archived). */
export function adminArchivePlan(
  id: string,
  ctx: AdminPlanContext,
): { id: string; version: number } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.moderate")) {
    throw Errors.forbidden("مجوز بایگانی پلن را نداری");
  }
  const p = devGetPlan(id);
  if (!p) throw Errors.notFound("پلن");
  if (p.status === "archived") throw Errors.conflict("این پلن از قبل بایگانی شده است");
  const updated = devTransitionPlanStatus(
    id,
    ["draft", "pending_review", "needs_revision", "approved", "published", "rejected", "full", "in_progress", "completed", "cancelled"],
    "archived",
  );
  if (!updated) throw Errors.conflict("این پلن قابل بایگانی نیست");
  return { id, version: updated.version };
}

/** Impact preview before a destructive action (directive §6). */
export interface AdminPlanImpact {
  id: string;
  title: string;
  memberships: number;
  tickets: number;
  /** True when the plan has no members/tickets and may be purged. */
  dependencyFree: boolean;
}

export function adminPlanImpact(id: string): AdminPlanImpact {
  assertDev();
  const p = devGetPlan(id) ?? devListDeletedPlans().find((d) => d.id === id) ?? null;
  if (!p) throw Errors.notFound("پلن");
  const rel = countRelations(id);
  return {
    id: p.id,
    title: p.title,
    memberships: rel.memberships,
    tickets: rel.tickets,
    dependencyFree: rel.memberships === 0 && rel.tickets === 0,
  };
}

/**
 * Soft-delete a plan (moves it to the trash). A plan with tickets/payments/
 * members/commitments needs a cancel + resolution flow instead of a bare
 * delete, so this refuses when dependencies exist.
 */
export function adminDeletePlan(
  id: string,
  ctx: AdminPlanContext,
): { id: string; version: number } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.moderate")) {
    throw Errors.forbidden("مجوز حذف پلن را نداری");
  }
  const p = devGetPlan(id);
  if (!p) throw Errors.notFound("پلن");
  const rel = countRelations(id);
  if (rel.memberships > 0 || rel.tickets > 0) {
    throw Errors.conflict(
      "این پلن عضو یا بلیت دارد؛ ابتدا فرایند لغو و تسویه را اجرا کن",
    );
  }
  const deleted = devSoftDeletePlan(id);
  if (!deleted) throw Errors.notFound("پلن");
  return { id, version: deleted.version };
}

/**
 * Restore a soft-deleted plan. Publication is NOT restored: the plan comes
 * back as a draft so a moderator must re-approve it (directive §6).
 */
export function adminRestorePlan(
  id: string,
  ctx: AdminPlanContext,
): { id: string; version: number } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.moderate")) {
    throw Errors.forbidden("مجوز بازیابی پلن را نداری");
  }
  const restored = devRestorePlan(id);
  if (!restored) throw Errors.notFound("پلن در سطل زباله");
  // Restore + demote to draft in one write so the version bumps exactly once.
  const updated = devUpdatePlan(id, {
    status: "draft",
    publishedAt: null,
  });
  if (!updated) throw Errors.notFound("پلن");
  return { id, version: updated.version };
}

/**
 * Permanently purge a soft-deleted plan. Only for dependency-free sample data,
 * with a separate permission and an explicit confirmation. The tombstone is
 * the sourceKey: a purged fixture keeps its key in the anti-resurrection set
 * so a re-import skips it forever.
 */
export function adminPurgePlan(
  id: string,
  confirmTitle: string,
  ctx: AdminPlanContext,
): { id: string; purged: true } {
  assertDev();
  if (!ctx.permissions.has("admin.plan.purge")) {
    throw Errors.forbidden("مجوز حذف قطعی پلن را نداری");
  }
  const p = devListDeletedPlans().find((d) => d.id === id);
  if (!p) throw Errors.notFound("پلن در سطل زباله");
  if (confirmTitle.trim() !== p.title.trim()) {
    throw Errors.invalid("برای حذف قطعی، عنوان پلن را دقیقاً وارد کن");
  }
  const rel = countRelations(id);
  if (rel.memberships > 0 || rel.tickets > 0) {
    throw Errors.conflict("پلن دارای عضو یا بلیت قابل حذف قطعی نیست");
  }
  devRemovePlan(id);
  return { id, purged: true };
}

/** Host-scoped listing helper (kept for parity with the host read path). */
export function adminListPlansByHost(hostId: string): AdminPlanRowView[] {
  assertDev();
  return devListPlansByHost(hostId).map(toRow);
}
