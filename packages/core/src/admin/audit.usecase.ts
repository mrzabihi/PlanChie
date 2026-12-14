import { adminActionLog, db } from "@planchie/db";
import {
  devAppendActionLog,
  devId,
  devListActionLog,
  isAdminDevMode,
  type DevAdminActionLog,
} from "./dev-store";

/**
 * Append-only admin action audit log — Phase 2, P2.3.
 *
 * Every state-changing admin action (plan review, user suspend, role change,
 * approval decision, …) records one immutable row: who, what, when, which
 * entity, and the before/after snapshots. This is the authoritative business
 * audit trail (distinct from `admin_security_event`, which is auth lifecycle).
 *
 * APPEND-ONLY BY DESIGN: this module exposes only `recordAdminAction` (insert)
 * and `listAdminActions` (read). There is deliberately no update or delete
 * function, and the production DB role should be granted INSERT + SELECT only
 * on `admin_action_log`. A trail that can be edited is not a trail.
 */

export interface AdminActionInput {
  /** The admin who performed the action (null only for system actions). */
  adminId: string | null;
  /** Stable action key, e.g. "plan.review.approve", "user.suspend". */
  action: string;
  /** Entity kind, e.g. "plan", "user", "admin". */
  entityType: string;
  entityId?: string | null;
  /** Relevant fields BEFORE the action (never secrets). */
  before?: Record<string, unknown> | null;
  /** Relevant fields AFTER the action (never secrets). */
  after?: Record<string, unknown> | null;
  reason?: string | null;
  /** The approval request that authorized this action, if any. */
  approvalId?: string | null;
  /** Salted hash of the request IP (never the raw IP). */
  ipHash?: string | null;
}

export interface AdminActionView {
  id: string;
  adminId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  approvalId: string | null;
  ipHash: string | null;
  createdAt: string;
}

function toView(row: DevAdminActionLog): AdminActionView {
  return {
    id: row.id,
    adminId: row.adminId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    before: row.before,
    after: row.after,
    reason: row.reason,
    approvalId: row.approvalId,
    ipHash: row.ipHash,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

/**
 * Record one admin action. Best-effort: an audit-write failure must never
 * silently swallow the action, so callers should treat a throw as fatal for the
 * action (write-ahead: log first, then apply). Returns the created row id.
 */
export async function recordAdminAction(input: AdminActionInput): Promise<string> {
  if (isAdminDevMode()) {
    const row: DevAdminActionLog = {
      id: devId(),
      adminId: input.adminId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      before: input.before ?? null,
      after: input.after ?? null,
      reason: input.reason ?? null,
      approvalId: input.approvalId ?? null,
      ipHash: input.ipHash ?? null,
      createdAt: Date.now(),
    };
    devAppendActionLog(row);
    return row.id;
  }

  const [inserted] = await db
    .insert(adminActionLog)
    .values({
      adminId: input.adminId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      before: input.before ?? null,
      after: input.after ?? null,
      reason: input.reason ?? null,
      approvalId: input.approvalId ?? null,
      ipHash: input.ipHash ?? null,
    })
    .returning({ id: adminActionLog.id });
  return inserted!.id;
}

export interface AdminActionFilter {
  entityType?: string;
  entityId?: string;
  adminId?: string;
  action?: string;
  limit?: number;
}

/** Read the audit trail (newest first). Read-only. */
export async function listAdminActions(filter?: AdminActionFilter): Promise<AdminActionView[]> {
  if (isAdminDevMode()) {
    return devListActionLog(filter).map(toView);
  }

  const { and, eq, desc } = await import("drizzle-orm");
  const conditions = [];
  if (filter?.entityType) conditions.push(eq(adminActionLog.entityType, filter.entityType));
  if (filter?.entityId) conditions.push(eq(adminActionLog.entityId, filter.entityId));
  if (filter?.adminId) conditions.push(eq(adminActionLog.adminId, filter.adminId));
  if (filter?.action) conditions.push(eq(adminActionLog.action, filter.action));

  const rows = await db
    .select()
    .from(adminActionLog)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(adminActionLog.createdAt))
    .limit(filter?.limit ?? 200);

  return rows.map((r) =>
    toView({
      id: r.id,
      adminId: r.adminId,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      before: (r.before as Record<string, unknown> | null) ?? null,
      after: (r.after as Record<string, unknown> | null) ?? null,
      reason: r.reason,
      approvalId: r.approvalId,
      ipHash: r.ipHash,
      createdAt: r.createdAt.getTime(),
    }),
  );
}
