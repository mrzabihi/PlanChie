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
// Three access levels (owner directive 2026-12-13):
//   public       — discoverable in search/calendar/map
//   private      — hidden from discovery; reachable via an authorized invite/link
//   confidential — only invited users / holders of a valid grant may view
export const VISIBILITIES = ["public", "private", "confidential"] as const;
export const PRICE_MODELS = ["free", "paid"] as const;
export const JOIN_POLICIES = ["open", "approval", "invite_only"] as const;
export const HOST_MODELS = ["individual", "organizer", "organization"] as const;
// 0004: timing (moment = happening now) and scope (who the plan is for)
export const PLAN_TIMINGS = ["moment", "schedule"] as const;
export const PLAN_SCOPES = ["self", "group", "community", "tribe"] as const;
export const PLAN_STATUSES = [
  "draft",
  "pending_review",
  "needs_revision",
  "approved",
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

// ── Plan collaborators («با چه کسانی» — people picker, gap G2) ───────────
// A co-organizer is a real account the host adds to a plan with a role. This
// is distinct from `planMembership` (participants): a collaborator helps run
// the plan, a member attends it. Roles are deliberately narrow.
export const PLAN_COLLABORATOR_ROLES = ["co_host", "assistant", "sponsor"] as const;
export const PLAN_COLLABORATOR_STATUSES = ["invited", "accepted", "declined", "removed"] as const;

// ── Channel (CIMO phase 1) ──────────────────────────────────────────────
export const CHANNEL_VISIBILITIES = ["public", "private", "secret"] as const;
export const CHANNEL_JOIN_POLICIES = ["open", "approval", "invite_only"] as const;
export const CHANNEL_STATUSES = ["active", "paused", "closed"] as const;
export const CHANNEL_MEMBER_ROLES = ["owner", "admin", "member"] as const;
export const CHANNEL_MEMBER_STATUSES = ["active", "invited", "banned", "left"] as const;

// ── Occurrence (CIMO phase 2): a scheduled instance of a Plan ────────────
// A Plan is a reusable template (title/world/policy/…); an Occurrence carries
// the concrete schedule + capacity of one instance.
export const OCCURRENCE_STATUSES = [
  "scheduled",
  "open",
  "full",
  "in_progress",
  "completed",
  "cancelled",
] as const;

// ── Plan join request (CIMO phase 2): admission to a single occurrence ────
export const JOIN_REQUEST_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "withdrawn",
  "expired",
] as const;

// ── Disclosure (CIMO phase 3): scheduled info-hiding ──────────────────────
export const DISCLOSURE_FIELDS = [
  "title",
  "cover",
  "date",
  "exact_time",
  "exact_address",
  "meeting_link",
  "qr",
] as const;

export const DISCLOSURE_REVEAL_RULES = [
  "immediate",
  "before_start",
  "after_approval",
  "after_payment",
] as const;

// ── Physical difficulty (owner directive 2026-12-13) ──────────────────────
// For experiences like hiking: how demanding the activity is. Shown before
// signup and on the ticket so a participant can self-assess.
export const PHYSICAL_LEVELS = ["easy", "moderate", "hard", "extreme"] as const;

// ── Ticket / Check-in (CIMO phase 4) ──────────────────────────────────────
export const TICKET_STATUSES = ["issued", "checked_in", "voided", "expired"] as const;
export const CHECK_IN_METHODS = ["qr", "manual"] as const;

// ── Discount codes (owner directive 2026-12-13) ──────────────────────────
// A code is either a percentage off or a fixed amount off. It never reserves
// capacity and never issues a ticket on its own — it only reduces an order's
// payable amount, validated server-side and consumed atomically.
export const DISCOUNT_KINDS = ["percent", "amount"] as const;
export const DISCOUNT_STATUSES = ["active", "disabled"] as const;

// ── Split bills (PR09) ────────────────────────────────────────────────────
// A host-recorded split is always `manual` — never a gateway confirmation.
export const SPLIT_CONFIRMATIONS = ["manual"] as const;

// ── Notifications (CIMO phase 6): push device subscription ────────────────
export const DEVICE_PLATFORMS = ["web", "android", "ios"] as const;

// ── Reputation (redesign Phase 2): three independent rating identities ────
// A rating is only eligible after server-verified attendance; it starts
// `pending` and a curator approves/rejects/flags it. Never merged across the
// three identities (experience / organizer / group).
export const RATING_STATUSES = ["pending", "approved", "rejected", "flagged"] as const;
export const RATING_SOURCES = ["verified_attendance", "host_verified"] as const;

export type DeliveryMode = (typeof DELIVERY_MODES)[number];
export type Visibility = (typeof VISIBILITIES)[number];
export type PriceModel = (typeof PRICE_MODELS)[number];
export type JoinPolicy = (typeof JOIN_POLICIES)[number];
export type HostModel = (typeof HOST_MODELS)[number];
export type PlanTiming = (typeof PLAN_TIMINGS)[number];
export type PlanScope = (typeof PLAN_SCOPES)[number];
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];
export type MembershipSource = (typeof MEMBERSHIP_SOURCES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];
export type DiscountStatus = (typeof DISCOUNT_STATUSES)[number];
export type InvitationScope = (typeof INVITATION_SCOPES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type PlanCollaboratorRole = (typeof PLAN_COLLABORATOR_ROLES)[number];
export type PlanCollaboratorStatus = (typeof PLAN_COLLABORATOR_STATUSES)[number];
export type ChannelVisibility = (typeof CHANNEL_VISIBILITIES)[number];
export type ChannelJoinPolicy = (typeof CHANNEL_JOIN_POLICIES)[number];
export type ChannelStatus = (typeof CHANNEL_STATUSES)[number];
export type ChannelMemberRole = (typeof CHANNEL_MEMBER_ROLES)[number];
export type ChannelMemberStatus = (typeof CHANNEL_MEMBER_STATUSES)[number];
export type OccurrenceStatus = (typeof OCCURRENCE_STATUSES)[number];
export type JoinRequestStatus = (typeof JOIN_REQUEST_STATUSES)[number];
export type DisclosureField = (typeof DISCLOSURE_FIELDS)[number];
export type DisclosureRevealRule = (typeof DISCLOSURE_REVEAL_RULES)[number];
export type PhysicalLevel = (typeof PHYSICAL_LEVELS)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type CheckInMethod = (typeof CHECK_IN_METHODS)[number];
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];
export type RatingStatus = (typeof RATING_STATUSES)[number];
export type RatingSource = (typeof RATING_SOURCES)[number];
export type SplitConfirmation = (typeof SPLIT_CONFIRMATIONS)[number];

/** Helper: build a SQL `IN (...)` check from a const tuple. */
export function inList(values: readonly string[]): string {
  return values.map((v) => `'${v}'`).join(", ");
}
