import { and, eq, sql } from "drizzle-orm";
import { adminApprovalRequest, db } from "@planchie/db";
import { Errors } from "@planchie/shared";
import {
  devCreateApproval,
  devFindApproval,
  devListApprovals,
  devUpdateApproval,
  isAdminDevMode,
  type DevAdminApproval,
} from "./dev-store";
import { effectivePermissions, isMakerChecker, type AdminPermission } from "./permissions";
import { logAdminSecurityEvent } from "./security-event";
import { recordAdminAction } from "./audit.usecase";

/**
 * Maker-checker (dual-approval) workflow — Phase 2.
 *
 * Non-negotiable #10 and the admin work order require that a single admin can
 * never flip a money / membership / permission / suspension state. The rule:
 *
 *   1. The MAKER (an admin holding the permission) opens an approval request
 *      describing the action and its exact payload.
 *   2. A DIFFERENT admin (the CHECKER) — also holding the permission — approves
 *      or rejects it. The maker cannot approve their own request.
 *   3. Only on approval is the action applied, and the applied result is stored
 *      on the request for the audit trail.
 *
 * Requests expire (default 24h) so a stale approval cannot be applied much
 * later. Every transition writes a security event.
 */

export const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export interface ApprovalActor {
  adminId: string;
  roles: readonly string[];
  permissionOverrides?: readonly { permissionKey: string; granted: boolean }[];
}

export interface CreateApprovalInput {
  permission: AdminPermission;
  action: string;
  entityType: string;
  entityId?: string | null;
  payload: Record<string, unknown>;
  reason: string;
}

export interface ApprovalView {
  id: string;
  permission: string;
  action: string;
  entityType: string;
  entityId: string | null;
  payload: Record<string, unknown>;
  reason: string;
  status: "pending" | "approved" | "rejected" | "expired";
  makerAdminId: string;
  checkerAdminId: string | null;
  result: Record<string, unknown> | null;
  checkerNote: string | null;
  createdAt: number;
  decidedAt: number | null;
  expiresAt: number;
}

function toView(a: DevAdminApproval): ApprovalView {
  return {
    id: a.id,
    permission: a.permission,
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    payload: a.payload,
    reason: a.reason,
    status: a.status,
    makerAdminId: a.makerAdminId,
    checkerAdminId: a.checkerAdminId,
    result: a.result,
    checkerNote: a.checkerNote,
    createdAt: a.createdAt,
    decidedAt: a.decidedAt,
    expiresAt: a.expiresAt,
  };
}

function actorHas(actor: ApprovalActor, permission: AdminPermission): boolean {
  return effectivePermissions(
    actor.roles as never,
    (actor.permissionOverrides ?? []) as never,
  ).has(permission);
}

/**
 * Open an approval request. The maker must hold the permission and the action
 * must be a maker-checker action (a non-sensitive action should be applied
 * directly, not routed through here).
 */
export async function createApprovalRequest(
  actor: ApprovalActor,
  input: CreateApprovalInput,
): Promise<ApprovalView> {
  if (!isMakerChecker(input.permission)) {
    throw Errors.validation({
      permission: "این عملیات نیاز به تأیید دوگانه ندارد و باید مستقیم انجام شود",
    });
  }
  if (!actorHas(actor, input.permission)) {
    throw Errors.forbidden("برای درخواست این عملیات مجوز نداری");
  }
  if (typeof input.reason !== "string" || input.reason.trim().length === 0) {
    throw Errors.validation({ reason: "دلیل درخواست را بنویس" });
  }

  const now = Date.now();
  const expiresAt = now + APPROVAL_TTL_MS;

  if (isAdminDevMode()) {
    const approval: DevAdminApproval = {
      id: crypto.randomUUID(),
      permission: input.permission,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      payload: input.payload,
      reason: input.reason.trim(),
      status: "pending",
      makerAdminId: actor.adminId,
      checkerAdminId: null,
      result: null,
      checkerNote: null,
      createdAt: now,
      decidedAt: null,
      expiresAt,
    };
    devCreateApproval(approval);
    await logAdminSecurityEvent({
      adminId: actor.adminId,
      event: "approval_requested",
      severity: "info",
      ipHash: null,
      meta: { approvalId: approval.id, action: input.action, permission: input.permission },
    });
    return toView(approval);
  }

  const [row] = await db
    .insert(adminApprovalRequest)
    .values({
      permission: input.permission,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      payload: input.payload,
      reason: input.reason.trim(),
      status: "pending",
      makerAdminId: actor.adminId,
      expiresAt: new Date(expiresAt),
    })
    .returning();
  if (!row) throw Errors.conflict("ثبت درخواست تأیید ناموفق بود");

  await logAdminSecurityEvent({
    adminId: actor.adminId,
    event: "approval_requested",
    severity: "info",
    ipHash: null,
    meta: { approvalId: row.id, action: input.action, permission: input.permission },
  });

  return toView({
    id: row.id,
    permission: row.permission,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    payload: row.payload as Record<string, unknown>,
    reason: row.reason,
    status: row.status as ApprovalView["status"],
    makerAdminId: row.makerAdminId,
    checkerAdminId: row.checkerAdminId,
    result: row.result as Record<string, unknown> | null,
    checkerNote: row.checkerNote,
    createdAt: row.createdAt.getTime(),
    decidedAt: row.decidedAt ? row.decidedAt.getTime() : null,
    expiresAt: row.expiresAt.getTime(),
  });
}

/**
 * Atomically claim a pending request for a checker. Returns true only if THIS
 * call flipped it pending→approved; a concurrent/duplicate call gets false and
 * must not apply the side effect. The result is filled in later by
 * finalizeClaim once the effect has run.
 */
async function claimPending(
  approvalId: string,
  checkerAdminId: string,
  now: number,
): Promise<boolean> {
  if (isAdminDevMode()) {
    const current = devFindApproval(approvalId);
    if (!current || current.status !== "pending") return false;
    devUpdateApproval(approvalId, {
      status: "approved",
      checkerAdminId,
      decidedAt: now,
    });
    return true;
  }
  const rows = await db
    .update(adminApprovalRequest)
    .set({ status: "approved", checkerAdminId, decidedAt: new Date(now) })
    .where(
      and(eq(adminApprovalRequest.id, approvalId), eq(adminApprovalRequest.status, "pending")),
    )
    .returning({ id: adminApprovalRequest.id });
  return rows.length > 0;
}

/** Store the applied result + note on an already-claimed request. */
async function finalizeClaim(
  approvalId: string,
  result: Record<string, unknown>,
  checkerNote: string | null,
): Promise<void> {
  if (isAdminDevMode()) {
    devUpdateApproval(approvalId, { result, checkerNote });
    return;
  }
  await db
    .update(adminApprovalRequest)
    .set({ result, checkerNote })
    .where(eq(adminApprovalRequest.id, approvalId));
}

/** Release a claim back to pending when the side effect failed. */
async function releaseClaim(approvalId: string): Promise<void> {
  if (isAdminDevMode()) {
    devUpdateApproval(approvalId, {
      status: "pending",
      checkerAdminId: null,
      decidedAt: null,
    });
    return;
  }
  await db
    .update(adminApprovalRequest)
    .set({ status: "pending", checkerAdminId: null, decidedAt: null })
    .where(eq(adminApprovalRequest.id, approvalId));
}

/**
 * Approve a pending request. The checker must be a DIFFERENT admin who holds
 * the permission. `apply` is the side-effecting function that performs the
 * action; it runs only after all guards pass, and its result is stored.
 */
export async function approveRequest(
  checker: ApprovalActor,
  approvalId: string,
  apply: (approval: ApprovalView) => Promise<Record<string, unknown>>,
  note?: string,
): Promise<ApprovalView> {
  const approval = await loadPending(approvalId);
  if (approval.makerAdminId === checker.adminId) {
    throw Errors.forbidden("درخواست خودت را نمی‌توانی تأیید کنی");
  }
  if (!actorHas(checker, approval.permission as AdminPermission)) {
    throw Errors.forbidden("برای تأیید این عملیات مجوز نداری");
  }

  // Claim the request atomically BEFORE applying the side effect. Two concurrent
  // checkers (or a retried request) both pass loadPending while it is still
  // pending; only the one whose conditional UPDATE flips pending→approved wins.
  // The loser must NOT run apply() — otherwise a non-idempotent money effect
  // (refund/settle) would execute twice while only one status flip "wins".
  const now = Date.now();
  const claimed = await claimPending(approvalId, checker.adminId, now);
  if (!claimed) {
    throw Errors.conflict("این درخواست قبلاً بررسی شده است");
  }

  // Now that we exclusively own the transition, run the side effect. If it
  // throws, release the claim back to pending so the request is not stuck
  // "approved" with no applied result.
  let result: Record<string, unknown>;
  try {
    result = await apply(approval);
  } catch (err) {
    await releaseClaim(approvalId);
    throw err;
  }

  await finalizeClaim(approvalId, result, note?.trim() || null);

  await logAdminSecurityEvent({
    adminId: checker.adminId,
    event: "approval_approved",
    severity: "warning",
    ipHash: null,
    meta: { approvalId, action: approval.action, makerAdminId: approval.makerAdminId },
  });

  // Business audit trail: the applied action, its payload, and the outcome.
  await recordAdminAction({
    adminId: checker.adminId,
    action: `approval.approve:${approval.action}`,
    entityType: approval.entityType,
    entityId: approval.entityId,
    before: { status: "pending", payload: approval.payload },
    after: { status: "approved", result },
    reason: note?.trim() || approval.reason,
    approvalId,
  });

  return { ...approval, status: "approved", checkerAdminId: checker.adminId, result, decidedAt: now };
}

/** Reject a pending request. The checker must be a different admin. */
export async function rejectRequest(
  checker: ApprovalActor,
  approvalId: string,
  note: string,
): Promise<ApprovalView> {
  const approval = await loadPending(approvalId);
  if (approval.makerAdminId === checker.adminId) {
    throw Errors.forbidden("درخواست خودت را نمی‌توانی رد کنی");
  }
  if (!actorHas(checker, approval.permission as AdminPermission)) {
    throw Errors.forbidden("برای رد این عملیات مجوز نداری");
  }
  if (typeof note !== "string" || note.trim().length === 0) {
    throw Errors.validation({ note: "دلیل رد را بنویس" });
  }

  const now = Date.now();
  if (isAdminDevMode()) {
    devUpdateApproval(approvalId, {
      status: "rejected",
      checkerAdminId: checker.adminId,
      checkerNote: note.trim(),
      decidedAt: now,
    });
  } else {
    await db
      .update(adminApprovalRequest)
      .set({
        status: "rejected",
        checkerAdminId: checker.adminId,
        checkerNote: note.trim(),
        decidedAt: new Date(now),
      })
      .where(
        and(eq(adminApprovalRequest.id, approvalId), eq(adminApprovalRequest.status, "pending")),
      );
  }

  await logAdminSecurityEvent({
    adminId: checker.adminId,
    event: "approval_rejected",
    severity: "info",
    ipHash: null,
    meta: { approvalId, action: approval.action },
  });

  await recordAdminAction({
    adminId: checker.adminId,
    action: `approval.reject:${approval.action}`,
    entityType: approval.entityType,
    entityId: approval.entityId,
    before: { status: "pending", payload: approval.payload },
    after: { status: "rejected" },
    reason: note.trim(),
    approvalId,
  });

  return {
    ...approval,
    status: "rejected",
    checkerAdminId: checker.adminId,
    checkerNote: note.trim(),
    decidedAt: now,
  };
}

/** Load a request that is still pending and not expired. */
async function loadPending(approvalId: string): Promise<ApprovalView> {
  if (isAdminDevMode()) {
    const a = devFindApproval(approvalId);
    if (!a) throw Errors.notFound("درخواست تأیید");
    if (a.status !== "pending") throw Errors.conflict("این درخواست دیگر در انتظار تأیید نیست");
    if (a.expiresAt <= Date.now()) {
      devUpdateApproval(approvalId, { status: "expired", decidedAt: Date.now() });
      throw Errors.conflict("این درخواست منقضی شده است");
    }
    return toView(a);
  }

  const [row] = await db
    .select()
    .from(adminApprovalRequest)
    .where(eq(adminApprovalRequest.id, approvalId))
    .limit(1);
  if (!row) throw Errors.notFound("درخواست تأیید");
  if (row.status !== "pending") throw Errors.conflict("این درخواست دیگر در انتظار تأیید نیست");
  if (row.expiresAt.getTime() <= Date.now()) {
    await db
      .update(adminApprovalRequest)
      .set({ status: "expired", decidedAt: new Date() })
      .where(eq(adminApprovalRequest.id, approvalId));
    throw Errors.conflict("این درخواست منقضی شده است");
  }
  return toView({
    id: row.id,
    permission: row.permission,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    payload: row.payload as Record<string, unknown>,
    reason: row.reason,
    status: row.status as ApprovalView["status"],
    makerAdminId: row.makerAdminId,
    checkerAdminId: row.checkerAdminId,
    result: row.result as Record<string, unknown> | null,
    checkerNote: row.checkerNote,
    createdAt: row.createdAt.getTime(),
    decidedAt: row.decidedAt ? row.decidedAt.getTime() : null,
    expiresAt: row.expiresAt.getTime(),
  });
}

/** List approval requests, optionally filtered by status. */
export async function listApprovals(filter?: {
  status?: ApprovalView["status"];
}): Promise<ApprovalView[]> {
  if (isAdminDevMode()) {
    return devListApprovals({ status: filter?.status }).map(toView);
  }
  const rows = filter?.status
    ? await db
        .select()
        .from(adminApprovalRequest)
        .where(eq(adminApprovalRequest.status, filter.status))
        .orderBy(sql`${adminApprovalRequest.createdAt} DESC`)
    : await db
        .select()
        .from(adminApprovalRequest)
        .orderBy(sql`${adminApprovalRequest.createdAt} DESC`);
  return rows.map((row) =>
    toView({
      id: row.id,
      permission: row.permission,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      payload: row.payload as Record<string, unknown>,
      reason: row.reason,
      status: row.status as ApprovalView["status"],
      makerAdminId: row.makerAdminId,
      checkerAdminId: row.checkerAdminId,
      result: row.result as Record<string, unknown> | null,
      checkerNote: row.checkerNote,
      createdAt: row.createdAt.getTime(),
      decidedAt: row.decidedAt ? row.decidedAt.getTime() : null,
      expiresAt: row.expiresAt.getTime(),
    }),
  );
}
