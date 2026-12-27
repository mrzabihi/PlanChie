/**
 * D07 — the decision card and its action.
 *
 * Pure: takes a discovery record + the viewer's relationship to it and
 * returns the card fields and the ONE primary action. The web layer renders
 * it; the tests pin the mapping.
 *
 * Rules encoded here (directive §۴ D07):
 *  - Title, kind, nearest matching session, neighbourhood, price and unit,
 *    capacity status, valid distance in priority order.
 *  - Time and price must belong to ONE option (the same session).
 *  - Event → «انتخاب سانس / رزرو»; open plan → «پیوستن»; approval plan →
 *    «درخواست عضویت»; place → «افزودن به پلن».
 *  - Distinguish request-sent, member, completed, cancelled, ended.
 *  - Waitlist only if supported (not supported → never offered).
 *  - Login returns to the previous selection; after login do NOT
 *    auto-finalize finance or membership.
 */

import type { DiscoveryPlan } from "./types";

export type DecisionActionKind =
  | "book_session"
  | "join"
  | "request_membership"
  | "add_to_plan"
  | "waitlist"
  | "none";

export interface DecisionAction {
  kind: DecisionActionKind;
  label: string;
  /** True when the action needs a signed-in user first. */
  requiresLogin: boolean;
  /** True when the action is currently disabled (with a reason). */
  disabled: boolean;
  reason?: string;
}

/** The viewer's relationship to the record, as the server reports it. */
export type ViewerRelation =
  | "guest"
  | "none"
  | "request_sent"
  | "member"
  | "completed"
  | "cancelled"
  | "ended";

export interface DecisionCard {
  displayKey: string;
  kind: "event" | "plan" | "venue";
  id: string;
  title: string;
  /** Nearest matching session (the one the card's time/price belong to). */
  session: {
    occurrenceId: string | null;
    startsAt: string | null;
    endsAt: string | null;
    priceModel: "free" | "paid";
    priceKnown: boolean;
  } | null;
  neighborhood: string | null;
  priceLabel: string;
  priceUnit: string | null;
  capacityStatus: string;
  distanceKm: number | null;
  action: DecisionAction;
  /** True when the record is ended/cancelled — no action offered. */
  terminal: boolean;
}

/** D07 — price label for ONE session; unknown price is never «رایگان». */
export function priceLabelFor(session: {
  priceModel: "free" | "paid";
  priceKnown: boolean;
}): string {
  if (!session.priceKnown) return "قیمت نامشخص";
  return session.priceModel === "free" ? "رایگان" : "پرداختی";
}

/** D07 — capacity status text from the record's own numbers. */
export function capacityStatusFor(plan: DiscoveryPlan): string {
  if (plan.capacity === null) return "ظرفیت نامحدود";
  const remaining = Math.max(0, plan.capacity - plan.seatsTaken);
  if (remaining === 0) return "تکمیل ظرفیت";
  return `${remaining.toLocaleString("fa-IR")} جای باقی‌مانده`;
}

/**
 * D07 — the ONE primary action for a record, given the viewer's relation.
 * Order: terminal states first, then relation, then kind/join policy.
 */
export function decisionAction(
  plan: DiscoveryPlan,
  relation: ViewerRelation,
): DecisionAction {
  const kind = plan.kind ?? "plan";
  const status = plan.status ?? "published";

  if (relation === "cancelled" || status === "cancelled") {
    return { kind: "none", label: "لغو شده", requiresLogin: false, disabled: true, reason: "cancelled" };
  }
  if (relation === "ended" || status === "completed") {
    return { kind: "none", label: "برگزار شد", requiresLogin: false, disabled: true, reason: "ended" };
  }
  if (relation === "completed") {
    return { kind: "none", label: "تکمیل شده", requiresLogin: false, disabled: true, reason: "completed" };
  }
  if (relation === "member") {
    return { kind: "none", label: "عضو هستی", requiresLogin: false, disabled: true, reason: "member" };
  }
  if (relation === "request_sent") {
    return { kind: "none", label: "درخواست ارسال شد", requiresLogin: false, disabled: true, reason: "request_sent" };
  }

  const requiresLogin = relation === "guest";

  if (kind === "venue") {
    return { kind: "add_to_plan", label: "افزودن به پلن", requiresLogin, disabled: false };
  }
  if (kind === "event") {
    return { kind: "book_session", label: "انتخاب سانس / رزرو", requiresLogin, disabled: false };
  }
  // plan
  if (plan.joinPolicy === "approval") {
    return { kind: "request_membership", label: "درخواست عضویت", requiresLogin, disabled: false };
  }
  if (plan.joinPolicy === "invite_only") {
    // Never offered in discovery; if it somehow reaches here, no action.
    return { kind: "none", label: "دعوت‌نامه لازم است", requiresLogin: false, disabled: true, reason: "invite_only" };
  }
  return { kind: "join", label: "پیوستن", requiresLogin, disabled: false };
}

/**
 * D07 — build the decision card. `session` is the nearest matching session
 * (the caller picks it from the record's sessions); time and price come from
 * that SAME session so they can never disagree.
 */
export function buildDecisionCard(input: {
  plan: DiscoveryPlan;
  displayKey: string;
  session: {
    occurrenceId: string | null;
    startsAt: string | null;
    endsAt: string | null;
    priceModel: "free" | "paid";
    priceKnown: boolean;
  } | null;
  relation: ViewerRelation;
  distanceKm?: number | null;
}): DecisionCard {
  const { plan, session, relation } = input;
  const action = decisionAction(plan, relation);
  const terminal = action.kind === "none" && action.disabled;
  return {
    displayKey: input.displayKey,
    kind: plan.kind ?? "plan",
    id: plan.id,
    title: plan.title,
    session,
    neighborhood: plan.venue.addressBand ?? plan.venue.venueName ?? null,
    priceLabel: session ? priceLabelFor(session) : "قیمت نامشخص",
    priceUnit: plan.priceUnit ?? null,
    capacityStatus: capacityStatusFor(plan),
    distanceKm: input.distanceKm ?? plan.distanceKm ?? null,
    action,
    terminal,
  };
}

/**
 * D07 — after login the user returns to the previous selection, and the
 * login must NOT auto-finalize finance or membership. This returns the
 * post-login state: the same selection, with the action still pending.
 */
export function afterLogin<T extends { selectedId: string | null; pendingAction: DecisionActionKind | null }>(
  state: T,
): T {
  // Deliberately a no-op on the selection and the pending action: the user
  // must confirm the action themselves after returning.
  return { ...state };
}

/** D07 — waitlist is offered only when the product supports it (it does not). */
export function waitlistSupported(): boolean {
  return false;
}
