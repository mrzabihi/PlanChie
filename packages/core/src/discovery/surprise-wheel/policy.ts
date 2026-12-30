/**
 * Wheel policy — versioned settings with safe defaults and validation.
 *
 * Defaults (directive §۴): plan 70, group 25, gift 5; animation 5000ms;
 * Tehran time window 09:00–23:00; conservative gift caps.
 */

import type { WheelPolicy, WheelTypeShares } from "./types";

export const DEFAULT_TYPE_SHARES: WheelTypeShares = { plan: 70, group: 25, gift: 5 };

export const WHEEL_ANIMATION_MS = 5000;

export const DEFAULT_POLICY: WheelPolicy = {
  version: 1,
  enabled: true,
  emergencyStop: false,
  placements: { home: true, discover: true },
  design: "twelve",
  windowStartHour: 9,
  windowEndHour: 23,
  tz: "Asia/Tehran",
  typeShares: { ...DEFAULT_TYPE_SHARES },
  giftCaps: { perUser: 3, perCampaign: 1, daily: 50, total: 500 },
  attemptLimits: { perUserPerDay: 20, cooldownSeconds: 3 },
  freshnessWindowHours: 72,
  // §7.3 — imported sample records are OFF by default; only an explicit
  // experimental switch makes them selectable (and always labelled «نمونه»).
  includeSamples: false,
  animationMs: WHEEL_ANIMATION_MS,
  updatedAt: new Date(0).toISOString(),
  updatedBy: null,
  reason: null,
};

export interface PolicyValidation {
  ok: boolean;
  errors: string[];
}

/** Validate a policy before it is saved. Returns Persian error messages. */
export function validatePolicy(policy: WheelPolicy): PolicyValidation {
  const errors: string[] = [];
  const { plan, group, gift } = policy.typeShares;
  for (const [name, v] of [
    ["پلن", plan],
    ["گروه", group],
    ["هدیه", gift],
  ] as const) {
    if (!Number.isInteger(v) || v < 0 || v > 100) {
      errors.push(`سهم ${name} باید عدد صحیح بین ۰ تا ۱۰۰ باشد`);
    }
  }
  if (plan + group + gift !== 100) {
    errors.push("مجموع سهم‌ها باید دقیقاً ۱۰۰ باشد");
  }
  if (policy.windowStartHour < 0 || policy.windowStartHour > 23) {
    errors.push("ساعت شروع پنجره باید بین ۰ تا ۲۳ باشد");
  }
  if (policy.windowEndHour < 0 || policy.windowEndHour > 24) {
    errors.push("ساعت پایان پنجره باید بین ۰ تا ۲۴ باشد");
  }
  if (policy.windowStartHour >= policy.windowEndHour) {
    errors.push("ساعت پایان باید بعد از ساعت شروع باشد");
  }
  if (policy.animationMs !== WHEEL_ANIMATION_MS) {
    errors.push("مدت انیمیشن استاندارد باید ۵۰۰۰ میلی‌ثانیه باشد");
  }
  if (policy.giftCaps.perUser < 0 || policy.giftCaps.perCampaign < 0) {
    errors.push("سقف هدیه نمی‌تواند منفی باشد");
  }
  if (policy.giftCaps.daily < 0 || policy.giftCaps.total < 0) {
    errors.push("سقف روزانه و کل هدیه نمی‌تواند منفی باشد");
  }
  if (policy.attemptLimits.perUserPerDay < 1) {
    errors.push("سقف تلاش روزانه باید حداقل ۱ باشد");
  }
  if (policy.attemptLimits.cooldownSeconds < 0) {
    errors.push("فاصلهٔ بین تلاش‌ها نمی‌تواند منفی باشد");
  }
  if (policy.freshnessWindowHours < 1) {
    errors.push("پنجرهٔ تازگی باید حداقل ۱ ساعت باشد");
  }
  return { ok: errors.length === 0, errors };
}

/** Is the wheel currently allowed to spin at `now` (Tehran local hour)? */
export function isWithinWindow(policy: WheelPolicy, now: number): boolean {
  const hour = tehranHour(now);
  return hour >= policy.windowStartHour && hour < policy.windowEndHour;
}

/** Tehran local hour (0–23) for an epoch instant. */
export function tehranHour(now: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    hour: "numeric",
    hour12: false,
  }).formatToParts(new Date(now));
  const h = parts.find((p) => p.type === "hour")?.value ?? "0";
  const n = Number(h);
  return Number.isFinite(n) ? n % 24 : 0;
}

/** Tehran local day key (YYYY-MM-DD) for an epoch instant. */
export function tehranDayKey(now: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  const d = parts.find((p) => p.type === "day")?.value ?? "00";
  return `${y}-${m}-${d}`;
}

/** Next instant the window opens (epoch ms), or null when already open. */
export function nextWindowOpen(policy: WheelPolicy, now: number): number | null {
  if (isWithinWindow(policy, now)) return null;
  const hour = tehranHour(now);
  // Hours until the window opens today (or tomorrow).
  const deltaHours =
    hour < policy.windowStartHour
      ? policy.windowStartHour - hour
      : 24 - hour + policy.windowStartHour;
  return now + deltaHours * 3600_000;
}
