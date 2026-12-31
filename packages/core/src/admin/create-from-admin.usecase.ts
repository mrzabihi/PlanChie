/**
 * Directive §5 — «الگوی مشترک ایجاد و مدیریت از داخل پنل».
 *
 * The admin panel is a pure bridge client; the web process is the single
 * writer. This module is the write side of that bridge for the four resources
 * the directive names: users, groups (channels), invitations, and calendar
 * sessions.
 *
 * Every create follows the same contract as `adminCreatePlan`:
 *   - a per-action permission check (never a role string);
 *   - a unique `requestKey` (idempotent: a retry returns the same id and
 *     never creates a second record);
 *   - validation that reuses the SAME domain rules the member-facing flow
 *     uses, so admin and self-service can never diverge;
 *   - an append-only audit row written by the caller (web route), skipped on
 *     replay.
 *
 * Dev-only: each resource is gated by its own dev-mode predicate. The live PG
 * path is deliberately unwired and answers with a clear error rather than
 * pretending.
 */

import { Errors } from "@planchie/shared";
import { hmac } from "../auth/crypto";
import { encryptPhone } from "../auth/phone-encryption";
import { normalizeLoginIdentifier } from "../auth/login-method";
import {
  devCreateUser,
  devFindUserByHandle,
  devFindUserByIdentifier,
  devSetUserHandle,
  isDevAuthMode,
} from "../auth/dev-store";
import { canonicalizeUsername, validateUsername } from "../profile/username";
import { createChannel } from "../channel/channel.domain";
import {
  devCreateChannel,
  devGetChannelByHandle,
  isChannelDevMode,
} from "../channel/dev-store";
import { newInviteId } from "../invite/invite.entity";
import { hashPassword } from "../invite/password-hasher";
import { devCreateInvite, isDevInviteMode } from "../invite/dev-store";
import { devCreatePlan, devGetPlan, isDevPlanMode } from "../plan/dev-store";

/** The acting admin + the permissions they hold (from `effectivePermissions`). */
export interface AdminCreateContext {
  adminId: string;
  permissions: ReadonlySet<string>;
}

interface CreateReceipt {
  id: string;
  version: number;
}

const globalForCreate = globalThis as unknown as {
  __planchieAdminCreateKeys?: Map<string, CreateReceipt>;
};

function createKeys(): Map<string, CreateReceipt> {
  if (!globalForCreate.__planchieAdminCreateKeys) {
    globalForCreate.__planchieAdminCreateKeys = new Map();
  }
  return globalForCreate.__planchieAdminCreateKeys;
}

/** Test helper: clear the idempotency receipts between cases. */
export function devResetAdminCreateKeys(): void {
  createKeys().clear();
}

function requireRequestKey(requestKey: string): void {
  if (typeof requestKey !== "string" || requestKey.trim().length < 8) {
    throw Errors.invalid("کلید درخواست معتبر الزامی است");
  }
}

function replayOf(requestKey: string): CreateReceipt | null {
  return createKeys().get(requestKey) ?? null;
}

function remember(requestKey: string, receipt: CreateReceipt): void {
  createKeys().set(requestKey, receipt);
}

// ── users ────────────────────────────────────────────────────────────────

export interface AdminUserCreateInput {
  /** Phone (Iran-first E.164) or email — normalized with the login canonicalizer. */
  identifier: string;
  displayName?: string | null;
  /** Optional public handle; validated with the same rules as self-service. */
  handle?: string | null;
}

/**
 * Create a plain `user` account from the admin panel.
 *
 * Creation is NOT verification: the contact is stored unverified and the owner
 * must complete the normal OTP flow to sign in. No shared default password is
 * ever issued, and the role is forced to `user` — a privileged role still goes
 * through `admin.account.role.assign` (maker-checker).
 */
export function adminCreateUser(
  input: AdminUserCreateInput,
  requestKey: string,
  ctx: AdminCreateContext,
): { id: string; version: number; replayed: boolean } {
  if (!isDevAuthMode()) {
    throw Errors.conflict("ساخت کاربر در حالت پایگاه‌دادهٔ زنده هنوز فعال نشده است");
  }
  if (!ctx.permissions.has("admin.user.create")) {
    throw Errors.forbidden("مجوز ساخت کاربر را نداری");
  }
  requireRequestKey(requestKey);
  const existing = replayOf(requestKey);
  if (existing) return { id: existing.id, version: existing.version, replayed: true };

  const normalized = normalizeLoginIdentifier(input.identifier ?? "");
  if (!normalized) {
    throw Errors.invalid("شماره موبایل یا ایمیل معتبر نیست");
  }
  const identifierHash = hmac(normalized.canonical);
  const isEmail = normalized.kind === "email";

  const taken = devFindUserByIdentifier(identifierHash);
  if (taken) {
    throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
  }

  let canonicalHandle: string | null = null;
  if (input.handle && input.handle.trim().length > 0) {
    const v = validateUsername(input.handle);
    if (!v.ok) throw Errors.invalid(v.message ?? "نام کاربری معتبر نیست");
    canonicalHandle = canonicalizeUsername(input.handle);
    if (devFindUserByHandle(canonicalHandle)) {
      throw Errors.conflict("این نام کاربری قبلاً گرفته شده است");
    }
  }

  const displayName = input.displayName?.trim() || undefined;
  const created = devCreateUser({
    identifierHash,
    isEmail,
    role: "user",
    displayName,
    phoneEnc: isEmail ? null : encryptPhone(normalized.canonical),
  });
  if (canonicalHandle) devSetUserHandle(created.id, canonicalHandle);

  const receipt: CreateReceipt = { id: created.id, version: 1 };
  remember(requestKey, receipt);
  return { id: receipt.id, version: receipt.version, replayed: false };
}

// ── groups (channels) ────────────────────────────────────────────────────

export interface AdminGroupCreateInput {
  handle: string;
  name: string;
  description?: string | null;
  visibility?: string;
  joinPolicy?: string;
}

/** Create a group (channel) from the admin panel. */
export function adminCreateGroup(
  input: AdminGroupCreateInput,
  requestKey: string,
  ctx: AdminCreateContext,
): { id: string; version: number; replayed: boolean } {
  if (!isChannelDevMode()) {
    throw Errors.conflict("ساخت گروه در حالت پایگاه‌دادهٔ زنده هنوز فعال نشده است");
  }
  if (!ctx.permissions.has("admin.group.manage")) {
    throw Errors.forbidden("مجوز مدیریت گروه را نداری");
  }
  requireRequestKey(requestKey);
  const existing = replayOf(requestKey);
  if (existing) return { id: existing.id, version: existing.version, replayed: true };

  const decision = createChannel({
    handle: input.handle ?? "",
    name: input.name ?? "",
    visibility: input.visibility,
    joinPolicy: input.joinPolicy,
  });
  if (!decision.ok) throw Errors.invalid(decision.message_fa);

  if (devGetChannelByHandle(decision.handle)) {
    throw Errors.conflict("این نشانی (@) قبلاً استفاده شده است");
  }

  const created = devCreateChannel({
    ownerId: ctx.adminId,
    handle: decision.handle,
    name: decision.name,
    description: input.description?.trim() || null,
    visibility: decision.visibility,
    joinPolicy: decision.joinPolicy,
    artChoice: null,
  });

  const receipt: CreateReceipt = { id: created.id, version: created.version };
  remember(requestKey, receipt);
  return { id: receipt.id, version: receipt.version, replayed: false };
}

// ── invitations ──────────────────────────────────────────────────────────

export interface AdminInviteCreateInput {
  planId: string;
  title: string;
  teaser?: string | null;
  password?: string | null;
  coverUrl?: string | null;
  startAt?: number | null;
  endAt?: number | null;
  locationSummary?: string | null;
  expiresAt?: number | null;
  maxUses?: number | null;
}

const DEFAULT_TEASER = "یه دعوت منتظرته";

/**
 * Create an invitation from the admin panel.
 *
 * Unlike the member-facing `createInvite` (which requires the caller to be the
 * plan's host), this path is authorized by `admin.invite.manage` and records
 * the acting admin as `createdBy` — the same admin-bypass precedent as
 * `adminCancelInvite`.
 */
export async function adminCreateInvite(
  input: AdminInviteCreateInput,
  requestKey: string,
  ctx: AdminCreateContext,
): Promise<{ id: string; version: number; replayed: boolean }> {
  if (!isDevInviteMode()) {
    throw Errors.conflict("ساخت دعوت در حالت پایگاه‌دادهٔ زنده هنوز فعال نشده است");
  }
  if (!ctx.permissions.has("admin.invite.manage")) {
    throw Errors.forbidden("مجوز مدیریت دعوت‌ها را نداری");
  }
  requireRequestKey(requestKey);
  const existing = replayOf(requestKey);
  if (existing) return { id: existing.id, version: existing.version, replayed: true };

  const planId = (input.planId ?? "").trim();
  if (!planId) throw Errors.invalid("پلن دعوت الزامی است");
  const title = (input.title ?? "").trim();
  if (title.length < 1 || title.length > 120) {
    throw Errors.invalid("عنوان دعوت باید بین ۱ تا ۱۲۰ نویسه باشد");
  }
  const teaser = input.teaser?.trim() || DEFAULT_TEASER;
  if (teaser.length > 120) throw Errors.invalid("متن پیش‌نمایش حداکثر ۱۲۰ نویسه است");
  if (input.password != null && input.password !== "") {
    if (input.password.length < 4 || input.password.length > 200) {
      throw Errors.invalid("رمز دعوت باید بین ۴ تا ۲۰۰ نویسه باشد");
    }
  }
  if (input.maxUses != null && (!Number.isInteger(input.maxUses) || input.maxUses < 1)) {
    throw Errors.invalid("سقف استفاده باید عدد صحیح مثبت باشد");
  }
  if (input.expiresAt != null && (!Number.isInteger(input.expiresAt) || input.expiresAt < 0)) {
    throw Errors.invalid("زمان انقضا نامعتبر است");
  }
  if (input.startAt != null && input.endAt != null && input.endAt <= input.startAt) {
    throw Errors.invalid("پایان دعوت باید بعد از شروع آن باشد");
  }

  if (!devGetPlan(planId)) throw Errors.notFound("پلن");

  const passwordHash = input.password ? await hashPassword(input.password) : null;
  const created = devCreateInvite({
    id: newInviteId(),
    planId,
    title,
    teaser,
    passwordHash,
    coverUrl: input.coverUrl?.trim() || null,
    startAt: input.startAt ?? null,
    endAt: input.endAt ?? null,
    locationSummary: input.locationSummary?.trim() || null,
    expiresAt: input.expiresAt ?? null,
    maxUses: input.maxUses ?? null,
    createdBy: ctx.adminId,
  });

  const receipt: CreateReceipt = { id: created.id, version: 1 };
  remember(requestKey, receipt);
  return { id: receipt.id, version: receipt.version, replayed: false };
}

// ── calendar / sessions ──────────────────────────────────────────────────

export interface AdminSessionCreateInput {
  title: string;
  /** ISO timestamp — the session's start. */
  startsAt: string;
  endsAt?: string | null;
  capacity?: number | null;
  world?: string | null;
  hostId?: string;
  description?: string | null;
}

/**
 * Schedule a session from the admin panel.
 *
 * In the current model a session IS a scheduled plan: the calendar reads
 * `startsAt` off plans, and there is no separate occurrence store. This
 * creates a draft plan with a start time, gated by `admin.calendar.manage`
 * (not `admin.plan.moderate`, so a calendar scheduler need not also hold plan
 * moderation).
 */
export function adminCreateSession(
  input: AdminSessionCreateInput,
  requestKey: string,
  ctx: AdminCreateContext,
): { id: string; version: number; replayed: boolean } {
  if (!isDevPlanMode()) {
    throw Errors.conflict("زمان‌بندی جلسه در حالت پایگاه‌دادهٔ زنده هنوز فعال نشده است");
  }
  if (!ctx.permissions.has("admin.calendar.manage")) {
    throw Errors.forbidden("مجوز مدیریت تقویم را نداری");
  }
  requireRequestKey(requestKey);
  const existing = replayOf(requestKey);
  if (existing) return { id: existing.id, version: existing.version, replayed: true };

  const title = (input.title ?? "").trim();
  if (title.length < 2) throw Errors.invalid("عنوان جلسه باید دست‌کم دو نویسه باشد");
  const startsAt = (input.startsAt ?? "").trim();
  if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
    throw Errors.invalid("زمان شروع جلسه معتبر نیست");
  }
  const endsAt = input.endsAt?.trim() || null;
  if (endsAt) {
    if (Number.isNaN(Date.parse(endsAt))) throw Errors.invalid("زمان پایان جلسه معتبر نیست");
    if (Date.parse(endsAt) <= Date.parse(startsAt)) {
      throw Errors.invalid("پایان جلسه باید بعد از شروع آن باشد");
    }
  }
  if (input.capacity != null && (!Number.isInteger(input.capacity) || input.capacity < 1)) {
    throw Errors.invalid("ظرفیت باید عدد صحیح مثبت باشد");
  }

  const created = devCreatePlan({
    hostId: input.hostId?.trim() || ctx.adminId,
    title,
    description: input.description?.trim() || null,
    world: input.world?.trim() || null,
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "draft",
    capacity: input.capacity ?? null,
    timing: "schedule",
    scope: "group",
    startsAt,
    endsAt,
    location: null,
    amount: null,
    artChoice: null,
  });

  const receipt: CreateReceipt = { id: created.id, version: created.version };
  remember(requestKey, receipt);
  return { id: receipt.id, version: receipt.version, replayed: false };
}
