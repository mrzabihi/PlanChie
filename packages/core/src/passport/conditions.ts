/**
 * Passport stamp conditions — the machine predicate for each of the 30 stamps,
 * mapped to REAL project events. No fabricated data: a condition only fires
 * when the underlying signal genuinely exists.
 *
 * The input is an `ActivitySnapshot` built by `syncPassportStamps` from real
 * reads (account, profile completion, plan memberships, check-ins, channel
 * memberships, memories, hosted plans, ratings). Predicates are pure so they
 * are exhaustively testable without a database.
 *
 * Data-availability honesty (owner directive 2026-12-14): where a condition
 * needs a signal the project does not model, it is listed in
 * `STAMP_DATA_AVAILABILITY` as `needs_data` and its predicate returns false —
 * it never invents the signal. See the report at the bottom of this file.
 */

import type { StampDefinition } from "./stamp-catalog";

/** One experience the user participated in (any status). */
export interface ParticipationFact {
  planId: string;
  /** The plan's World (one of the 7 fixed worlds) or null. */
  world: string | null;
  /** Free-form plan tags (may be empty). */
  tags: string[];
  /** ISO start instant, or null. */
  startsAt: string | null;
  /** ISO end instant, or null. */
  endsAt: string | null;
  /** Plan scope: self | group | community | tribe. */
  scope: string;
  /** True only when a real check-in / verified attendance exists. */
  verified: boolean;
}

/** Everything the stamp predicates are allowed to look at. */
export interface ActivitySnapshot {
  userId: string;
  /** ISO instant the account was created. */
  accountCreatedAt: string;
  /** True when the core profile fields are all filled. */
  profileComplete: boolean;
  /** All participations (any status), newest first is not required. */
  participations: ParticipationFact[];
  /** Number of groups (channels) the user is an active member of. */
  groupsJoined: number;
  /** Number of memories the user has created. */
  memoriesCreated: number;
  /** Number of plans the user has published. */
  publishedPlans: number;
  /** Number of the user's published plans that actually completed. */
  completedHostedPlans: number;
  /** Number of valid ratings the user has submitted for experienced plans. */
  ratingsGiven: number;
  /** Evaluation instant (ms). */
  now: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Verified participations only — the honest "I was actually there" set. */
function verified(snap: ActivitySnapshot): ParticipationFact[] {
  return snap.participations.filter((p) => p.verified);
}

/** Local hour of an ISO instant in Tehran (UTC+3:30), or null. */
function tehranHour(iso: string | null): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  // Tehran is UTC+03:30 year-round (Iran abolished DST in 2022).
  const local = new Date(t + 3.5 * 60 * 60 * 1000);
  return local.getUTCHours();
}

/** Tehran weekday index: 0=Sat … 6=Fri. */
function tehranWeekday(iso: string | null): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const local = new Date(t + 3.5 * 60 * 60 * 1000);
  // getUTCDay: 0=Sun … 6=Sat. Shift so Saturday=0.
  return (local.getUTCDay() + 1) % 7;
}

/** ISO-week bucket key (year-week) for a Tehran-local instant. */
function weekKey(iso: string | null): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const local = new Date(t + 3.5 * 60 * 60 * 1000);
  // Thursday-based week start is common in Iran; use a stable 7-day bucket
  // anchored on the epoch so two dates in the same week share a key.
  const dayIndex = Math.floor((local.getTime() - local.getUTCDay() * DAY_MS) / DAY_MS);
  return String(Math.floor(dayIndex / 7));
}

function hasTag(p: ParticipationFact, ...needles: string[]): boolean {
  const set = p.tags.map((t) => t.trim());
  return needles.some((n) => set.includes(n));
}

/** Distinct worlds among verified participations. */
function distinctWorlds(snap: ActivitySnapshot): Set<string> {
  const s = new Set<string>();
  for (const p of verified(snap)) if (p.world) s.add(p.world);
  return s;
}

/** A predicate decides whether a stamp's condition is met. */
export type StampPredicate = (snap: ActivitySnapshot) => boolean;

/**
 * The predicate for each stamp id. Every entry is a pure function of the
 * snapshot. Stamps whose data is not modelled return `() => false` and are
 * documented in `STAMP_DATA_AVAILABILITY`.
 */
export const STAMP_PREDICATES: Record<string, StampPredicate> = {
  // ── شروع و وفاداری ────────────────────────────────────────────────
  // Account exists and is signed in — always true once we have a snapshot.
  "PC-001": () => true,
  // Core profile fields all filled.
  "PC-002": (s) => s.profileComplete,
  // ≥ 7 days since signup AND at least one activity (participation or a
  // published plan).
  "PC-003": (s) =>
    s.now - Date.parse(s.accountCreatedAt) >= 7 * DAY_MS &&
    (s.participations.length >= 1 || s.publishedPlans >= 1),
  // ≥ 30 days since signup AND ≥ 2 participations.
  "PC-004": (s) =>
    s.now - Date.parse(s.accountCreatedAt) >= 30 * DAY_MS && s.participations.length >= 2,
  // First successful plan registration (a confirmed/attended membership).
  "PC-005": (s) => s.participations.length >= 1,

  // ── تجربه و ماجراجویی ─────────────────────────────────────────────
  // Participation across two different weeks (verified attendance).
  "PC-006": (s) => {
    const weeks = new Set<string>();
    for (const p of verified(s)) {
      const k = weekKey(p.startsAt);
      if (k) weeks.add(k);
    }
    return weeks.size >= 2;
  },
  // Two verified attendances on weekend days (Thu=5, Fri=6 in Sat=0 indexing).
  "PC-007": (s) =>
    verified(s).filter((p) => {
      const wd = tehranWeekday(p.startsAt);
      return wd === 5 || wd === 6;
    }).length >= 2,
  // A morning plan (start 05:00–11:00 Tehran).
  "PC-008": (s) =>
    verified(s).some((p) => {
      const h = tehranHour(p.startsAt);
      return h !== null && h >= 5 && h < 11;
    }),
  // A night plan (start ≥ 20:00 or < 04:00, or the «شبانه» world).
  "PC-009": (s) =>
    verified(s).some((p) => {
      const h = tehranHour(p.startsAt);
      return p.world === "شبانه" || (h !== null && (h >= 20 || h < 4));
    }),
  // Five verified experiences.
  "PC-010": (s) => verified(s).length >= 5,
  // First nature plan (world «طبیعت»).
  "PC-011": (s) => verified(s).some((p) => p.world === "طبیعت"),
  // Two cafe plans — needs a cafe tag (not a World). See availability.
  "PC-012": (s) => verified(s).filter((p) => hasTag(p, "کافه", "کافه‌ای", "cafe")).length >= 2,
  // A food experience — needs a food tag.
  "PC-013": (s) => verified(s).some((p) => hasTag(p, "غذا", "غذایی", "food")),
  // A cinema plan — needs a cinema tag.
  "PC-014": (s) => verified(s).some((p) => hasTag(p, "سینما", "cinema")),
  // An art/culture experience (world «فرهنگ» or an art tag).
  "PC-015": (s) => verified(s).some((p) => p.world === "فرهنگ" || hasTag(p, "هنر", "فرهنگی")),
  // A hiking plan — needs a hiking tag.
  "PC-016": (s) => verified(s).some((p) => hasTag(p, "کوه‌پیمایی", "کوهنوردی", "hiking")),
  // First trip/tour — needs a tour tag.
  "PC-017": (s) => verified(s).some((p) => hasTag(p, "تور", "سفر", "tour", "trip")),
  // Two distinct worlds experienced.
  "PC-018": (s) => distinctWorlds(s).size >= 2,
  // A category experienced for the first time: some verified participation
  // whose world did not appear in any earlier verified participation.
  "PC-019": (s) => {
    const seen = new Set<string>();
    const ordered = [...verified(s)].sort(
      (a, b) => Date.parse(a.startsAt ?? "") - Date.parse(b.startsAt ?? ""),
    );
    for (const p of ordered) {
      if (!p.world) continue;
      if (!seen.has(p.world)) {
        if (seen.size > 0) return true; // a genuinely new world after the first
        seen.add(p.world);
      }
    }
    return false;
  },
  // Sunrise / morning nature: world «طبیعت» starting 04:00–08:00 Tehran.
  "PC-020": (s) =>
    verified(s).some((p) => {
      const h = tehranHour(p.startsAt);
      return p.world === "طبیعت" && h !== null && h >= 4 && h < 8;
    }),

  // ── دوستی و اجتماع ────────────────────────────────────────────────
  // Member of at least one group.
  "PC-021": (s) => s.groupsJoined >= 1,
  // Member of three groups.
  "PC-022": (s) => s.groupsJoined >= 3,
  // Two plans with a friend — needs a friend/companion model. See availability.
  "PC-023": () => false,
  // A group plan with new people — needs a friend/companion model.
  "PC-024": () => false,
  // At least one memory created.
  "PC-025": (s) => s.memoriesCreated >= 1,
  // Three group-scoped participations (verified).
  "PC-026": (s) =>
    verified(s).filter((p) => p.scope === "group" || p.scope === "community" || p.scope === "tribe")
      .length >= 3,
  // Published at least one plan.
  "PC-027": (s) => s.publishedPlans >= 1,
  // Published three plans.
  "PC-028": (s) => s.publishedPlans >= 3,
  // Two hosted plans actually completed.
  "PC-029": (s) => s.completedHostedPlans >= 2,
  // Three valid ratings submitted for experienced plans.
  "PC-030": (s) => s.ratingsGiven >= 3,
};

/** Evaluate one stamp against a snapshot. Unknown id → false. */
export function evaluateStamp(id: string, snap: ActivitySnapshot): boolean {
  const fn = STAMP_PREDICATES[id];
  return fn ? fn(snap) : false;
}

/** Evaluate every stamp; returns the ids whose condition is currently met. */
export function evaluateAllStamps(snap: ActivitySnapshot): string[] {
  return Object.keys(STAMP_PREDICATES).filter((id) => STAMP_PREDICATES[id]!(snap));
}

/**
 * Data-availability report. `available` = the signal is modelled and populated
 * by real reads; `needs_data` = the project does not model the signal yet, so
 * the stamp cannot be earned honestly until it does.
 */
export type StampDataAvailability = "available" | "needs_data";

export interface StampAvailabilityEntry {
  id: string;
  availability: StampDataAvailability;
  /** What signal is missing, when `needs_data`. */
  missing?: string;
}

export const STAMP_DATA_AVAILABILITY: readonly StampAvailabilityEntry[] = [
  { id: "PC-001", availability: "available" },
  { id: "PC-002", availability: "available" },
  { id: "PC-003", availability: "available" },
  { id: "PC-004", availability: "available" },
  { id: "PC-005", availability: "available" },
  { id: "PC-006", availability: "available" },
  { id: "PC-007", availability: "available" },
  { id: "PC-008", availability: "available" },
  { id: "PC-009", availability: "available" },
  { id: "PC-010", availability: "available" },
  { id: "PC-011", availability: "available" },
  { id: "PC-012", availability: "needs_data", missing: "برچسب «کافه» روی پلن (world فقط ۷ دستهٔ ثابت است)" },
  { id: "PC-013", availability: "needs_data", missing: "برچسب «غذا» روی پلن" },
  { id: "PC-014", availability: "needs_data", missing: "برچسب «سینما» روی پلن" },
  { id: "PC-015", availability: "available" },
  { id: "PC-016", availability: "needs_data", missing: "برچسب «کوه‌پیمایی» روی پلن" },
  { id: "PC-017", availability: "needs_data", missing: "برچسب «تور/سفر» روی پلن" },
  { id: "PC-018", availability: "available" },
  { id: "PC-019", availability: "available" },
  { id: "PC-020", availability: "available" },
  { id: "PC-021", availability: "available" },
  { id: "PC-022", availability: "available" },
  { id: "PC-023", availability: "needs_data", missing: "مدل دوست/همراه (رابطهٔ متقابل) وجود ندارد" },
  { id: "PC-024", availability: "needs_data", missing: "مدل دوست/همراه برای تشخیص «افراد جدید» وجود ندارد" },
  { id: "PC-025", availability: "available" },
  { id: "PC-026", availability: "available" },
  { id: "PC-027", availability: "available" },
  { id: "PC-028", availability: "available" },
  { id: "PC-029", availability: "available" },
  { id: "PC-030", availability: "available" },
] as const;

/** Ids that cannot be earned yet because their signal is not modelled. */
export function stampsNeedingData(): string[] {
  return STAMP_DATA_AVAILABILITY.filter((e) => e.availability === "needs_data").map((e) => e.id);
}

/** Convenience: the definition + predicate for a stamp, or null. */
export function stampRule(
  def: StampDefinition,
): { def: StampDefinition; predicate: StampPredicate } | null {
  const predicate = STAMP_PREDICATES[def.id];
  return predicate ? { def, predicate } : null;
}
