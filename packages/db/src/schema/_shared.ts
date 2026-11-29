import { sql } from "drizzle-orm";

/**
 * Shared column helpers and enums.
 * Convention (docs/architecture/02 §1): text + CHECK instead of PG ENUM types
 * for easier migration. We use pgEnum only where the set is truly fixed and
 * small; otherwise CHECK constraints on text.
 */

export const timestamps = {
  createdAt: sql`now()`,
};

/** Reusable SQL fragments */
export const now = sql`now()`;

// ── Plan axes (independent — all 12 combinations valid) ──────────────────
export const DELIVERY_MODES = ["onsite", "online", "hybrid"] as const;
export const VISIBILITIES = ["public", "private"] as const;
export const PRICE_MODELS = ["free", "paid"] as const;
export const JOIN_POLICIES = ["open", "approval", "invite_only"] as const;
export const HOST_MODELS = ["individual", "organizer", "organization"] as const;
export const PLAN_STATUSES = [
  "draft",
  "pending_review",
  "published",
  "rejected",
  "full",
  "in_progress",
  "completed",
  "cancelled",
  "archived",
] as const;

export const MEMBERSHIP_STATUSES = [
  "requested",
  "approved",
  "confirmed",
  "checked_in",
  "attended",
  "no_show",
  "cancelled",
  "refunded",
  "rejected",
  "withdrawn",
  "expired",
] as const;

export const MEMBERSHIP_SOURCES = [
  "open",
  "approval",
  "invitation",
  "host_assigned",
  "comped",
] as const;

export const ORDER_STATUSES = [
  "created",
  "held",
  "awaiting_payment",
  "paid",
  "fulfilled",
  "failed",
  "expired",
  "cancelled",
  "reconciliation_required",
  "refunded",
  "partially_refunded",
] as const;

export const INVITATION_SCOPES = [
  "view_only",
  "join",
  "join_and_pay",
  "host_assigned",
] as const;

export const USER_STATUSES = ["active", "suspended", "deleted"] as const;

export type DeliveryMode = (typeof DELIVERY_MODES)[number];
export type Visibility = (typeof VISIBILITIES)[number];
export type PriceModel = (typeof PRICE_MODELS)[number];
export type JoinPolicy = (typeof JOIN_POLICIES)[number];
export type HostModel = (typeof HOST_MODELS)[number];
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];
export type MembershipSource = (typeof MEMBERSHIP_SOURCES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type InvitationScope = (typeof INVITATION_SCOPES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];

/** Helper: build a SQL `IN (...)` check from a const tuple. */
export function inList(values: readonly string[]): string {
  return values.map((v) => `'${v}'`).join(", ");
}
