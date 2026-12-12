import type { DisclosureField, DisclosureRevealRule } from "@planchie/db";
import { DisclosurePolicy } from "./disclosure.entity";

/**
 * Disclosure decisions (CIMO phase 3) — pure, testable, no DB.
 * The authoritative gate is `isRevealed`; `visibleAt` is a helper for UI
 * countdown ("این اطلاعات ۲ ساعت قبل از شروع باز میشود").
 */

/** The viewer's admission state toward the occurrence this policy governs. */
export type AdmissionState = "none" | "pending" | "approved" | "attended" | "rejected";

export interface DisclosureContext {
  now: Date;
  /** The occurrence's start; null = not scheduled yet. */
  startsAt: Date | null;
  admission: AdmissionState;
  paid: boolean;
}

/**
 * Whether `field` is currently revealed to a viewer described by `ctx`.
 * No DB write happens here — the read-model DTO must call this before exposing
 * any hidden field (the rule: nothing hidden may leak through map/calendar/
 * search/link-preview, so this gate lives in the DTO, not just the UI).
 */
export function isRevealed(
  policy: DisclosurePolicy,
  field: DisclosureField,
  ctx: DisclosureContext,
): boolean {
  const rule = policy.resolveRule(field);
  switch (rule) {
    case "immediate":
      return true;
    case "before_start": {
      if (ctx.startsAt === null) return false;
      const revealAt = ctx.startsAt.getTime() - policy.beforeStartDeltaHours * 60 * 60 * 1000;
      return ctx.now.getTime() >= revealAt;
    }
    case "after_approval":
      return ctx.admission === "approved" || ctx.admission === "attended";
    case "after_payment":
      return ctx.paid;
  }
}

/** A fixed point in time when a *time-based* rule flips, for UI countdown. */
export function visibleAt(
  policy: DisclosurePolicy,
  field: DisclosureField,
  ctx: DisclosureContext,
): Date | null {
  const rule = policy.resolveRule(field);
  switch (rule) {
    case "immediate":
      return new Date(0); // already visible
    case "before_start":
      if (ctx.startsAt === null) return null;
      return new Date(ctx.startsAt.getTime() - policy.beforeStartDeltaHours * 60 * 60 * 1000);
    default:
      return null; // condition-based (after_approval / after_payment), no fixed time
  }
}

/** Guard: is this a known disclosure field? (never trust jsonb input) */
export function isDisclosureField(value: unknown): value is DisclosureField {
  return (
    typeof value === "string" &&
    ["title", "cover", "date", "exact_time", "exact_address", "meeting_link", "qr"].includes(
      value,
    )
  );
}

/** Guard: is this a known reveal rule? */
export function isRevealRule(value: unknown): value is DisclosureRevealRule {
  return (
    typeof value === "string" &&
    ["immediate", "before_start", "after_approval", "after_payment"].includes(value)
  );
}

/**
 * Normalize a raw (jsonb) rules object into a safe `rules` map: drop unknown
 * fields, drop unknown rules, keep only valid `field → rule` pairs. This is the
 * last line of defence before a policy hits the read-model.
 */
export function sanitizeRules(raw: unknown): Partial<Record<DisclosureField, DisclosureRevealRule>> {
  if (typeof raw !== "object" || raw === null) return {};
  const out: Partial<Record<DisclosureField, DisclosureRevealRule>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isDisclosureField(key) && isRevealRule(value)) {
      out[key] = value;
    }
  }
  return out;
}

export const DEFAULT_BEFORE_START_DELTA_HOURS = 24;
