import { and, eq, inArray } from "drizzle-orm";
import { db, planMembership } from "@planchie/db";
import { isDevNoDbMode } from "../dev-mode";
import { faDigits, toJalaliTehran } from "../jalali";
import { devListMembershipsForUser } from "../plan/membership.dev-store";
import { listMyPlans } from "../plan/list-my-plans.usecase";
import { getPlan } from "../plan/get-plan.usecase";
import { listStamps } from "./usecase";

/**
 * PS06 — «بین مهرهایم تجربهای پیدا کنم».
 *
 * Builds the owner's experience index from REAL records only (stamps, hosted
 * plans, active memberships). Rules encoded here:
 *  - **No duplicates**: one row per planId. A recurring event (the same plan
 *    with several occurrences) appears ONCE, at its latest occurrence.
 *  - **Stable order**: newest first by `occurredAt`, then `planId` ascending as
 *    a deterministic tiebreaker — the same filters always produce the same
 *    order, page after page.
 *  - **Total is global**: `total` is computed over the WHOLE filtered set
 *    before slicing, never from the current page.
 *  - **Owner-scoped**: every read is filtered by the session's `userId`.
 *  - Filters: role (`all | hosted | attended`), Jalali year, world/topic.
 */

export type ExperienceRoleFilter = "all" | "hosted" | "attended";

export interface PassportExperienceItem {
  planId: string;
  title: string;
  world: string | null;
  city: string | null;
  /** Jalali year of the experience date (e.g. 1405). */
  year: number;
  /** Jalali date label «۱۴۰۵/۰۹/۱۵». */
  dateLabel: string;
  /** ISO instant used for stable ordering. */
  occurredAt: string;
  /** Roles the member held for this experience. */
  roles: ("host" | "participant")[];
  hasStamp: boolean;
  /** True when the plan is recurring (more than one occurrence). */
  recurring: boolean;
  /**
   * RG02 — the plan's persisted artwork choice (serialisable), or null for
   * auto. The web layer resolves the sticker id to a public URL so the same
   * sticker the host picked shows up on the passport after re-login.
   */
  artChoice: { kind: string; id?: number | null } | null;
  /**
   * RG02 — public URL of the chosen sticker, resolved by the web layer from
   * the sticker registry (never bundled into the client). Null when the plan
   * has no explicit sticker or the id is unknown.
   */
  artSrc?: string | null;
}

export interface PassportExperienceFilters {
  role?: ExperienceRoleFilter;
  year?: number | null;
  world?: string | null;
  page?: number;
  pageSize?: number;
}

export interface PassportExperiencePage {
  items: PassportExperienceItem[];
  /** Total across ALL pages of the filtered set (never the page length). */
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  filters: { role: ExperienceRoleFilter; year: number | null; world: string | null };
  facets: { years: number[]; worlds: string[] };
}

const DEFAULT_PAGE_SIZE = 6;
const MAX_PAGE_SIZE = 24;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function jalaliOf(ms: number): { year: number; label: string } {
  const { jy, jm, jd } = toJalaliTehran(ms);
  return {
    year: jy,
    label: `${faDigits(jy)}/${faDigits(pad2(jm))}/${faDigits(pad2(jd))}`,
  };
}

interface Candidate {
  planId: string;
  roles: Set<"host" | "participant">;
  hasStamp: boolean;
  occurredAt: string;
}

/** Collect the owner's candidate experiences (deduped by planId). */
async function collectCandidates(userId: string): Promise<Map<string, Candidate>> {
  const byPlan = new Map<string, Candidate>();
  const add = (
    planId: string,
    role: "host" | "participant",
    occurredAt: string,
    hasStamp: boolean,
  ) => {
    const existing = byPlan.get(planId);
    if (existing) {
      existing.roles.add(role);
      existing.hasStamp = existing.hasStamp || hasStamp;
      // Keep the latest occurrence for a recurring plan.
      if (Date.parse(occurredAt) > Date.parse(existing.occurredAt)) {
        existing.occurredAt = occurredAt;
      }
      return;
    }
    byPlan.set(planId, {
      planId,
      roles: new Set([role]),
      hasStamp,
      occurredAt,
    });
  };

  // 1) Stamps → attended experiences.
  const stamps = await listStamps(userId);
  for (const s of stamps) add(s.planId, "participant", s.earnedAt, true);

  // 2) Hosted plans → hosted experiences.
  const hosted = await listMyPlans(userId);
  for (const p of hosted) {
    const detail = await getPlan(p.id).catch(() => null);
    if (!detail) continue;
    const when = detail.endsAt ?? detail.startsAt ?? detail.createdAt;
    add(p.id, "host", when.toISOString(), false);
  }

  // 3) Active memberships → attended experiences.
  if (isDevNoDbMode()) {
    for (const m of devListMembershipsForUser(userId)) {
      if (["cancelled", "refunded", "rejected", "withdrawn", "expired"].includes(m.status)) {
        continue;
      }
      const detail = await getPlan(m.planId).catch(() => null);
      if (!detail) continue;
      const when = detail.endsAt ?? detail.startsAt ?? detail.createdAt;
      add(m.planId, m.role === "participant" ? "participant" : "host", when.toISOString(), false);
    }
  } else {
    const rows = await db
      .select({ planId: planMembership.planId, role: planMembership.role })
      .from(planMembership)
      .where(
        and(
          eq(planMembership.userId, userId),
          inArray(planMembership.status, ["confirmed", "attended", "requested", "waitlisted"]),
        ),
      );
    for (const m of rows) {
      const detail = await getPlan(m.planId).catch(() => null);
      if (!detail) continue;
      const when = detail.endsAt ?? detail.startsAt ?? detail.createdAt;
      add(m.planId, m.role === "participant" ? "participant" : "host", when.toISOString(), false);
    }
  }

  return byPlan;
}

/**
 * List the owner's experiences with filters, stable ordering, dedupe, and
 * global totals. Pure read — never mutates.
 */
export async function listPassportExperiences(
  userId: string,
  filters: PassportExperienceFilters = {},
): Promise<PassportExperiencePage> {
  const role: ExperienceRoleFilter =
    filters.role === "hosted" || filters.role === "attended" ? filters.role : "all";
  const year = typeof filters.year === "number" && Number.isFinite(filters.year) ? filters.year : null;
  const world = typeof filters.world === "string" && filters.world.trim() ? filters.world.trim() : null;
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(filters.pageSize ?? DEFAULT_PAGE_SIZE)),
  );

  const candidates = await collectCandidates(userId);

  // Resolve plan details once per candidate; skip plans that no longer exist
  // (e.g. the labeled demo stamp has no real plan behind it).
  const items: PassportExperienceItem[] = [];
  for (const c of candidates.values()) {
    const detail = await getPlan(c.planId).catch(() => null);
    if (!detail) continue;
    const when = detail.endsAt ?? detail.startsAt ?? detail.createdAt;
    const occurredAt = when.toISOString();
    const { year: jy, label } = jalaliOf(Date.parse(occurredAt));
    items.push({
      planId: c.planId,
      title: detail.title,
      world: detail.world,
      city: detail.location?.venueName ?? null,
      year: jy,
      dateLabel: label,
      occurredAt,
      roles: [...c.roles].sort(),
      hasStamp: c.hasStamp,
      recurring: detail.timing === "schedule",
      // RG02 — carry the host's persisted artwork choice through the index.
      artChoice: detail.artChoice
        ? {
            kind: detail.artChoice.kind,
            id: detail.artChoice.kind === "sticker" ? detail.artChoice.id : null,
          }
        : null,
    });
  }

  // Facets are computed over the UNFILTERED set so the filter controls stay
  // stable while the member narrows down.
  const years = [...new Set(items.map((i) => i.year))].sort((a, b) => b - a);
  const worlds = [...new Set(items.map((i) => i.world).filter((w): w is string => Boolean(w)))].sort(
    (a, b) => a.localeCompare(b, "fa"),
  );

  // Apply filters.
  const filtered = items.filter((i) => {
    if (role === "hosted" && !i.roles.includes("host")) return false;
    if (role === "attended" && !i.roles.includes("participant")) return false;
    if (year !== null && i.year !== year) return false;
    if (world !== null && i.world !== world) return false;
    return true;
  });

  // Stable order: newest first, then planId ascending as a deterministic tiebreak.
  filtered.sort((a, b) => {
    const dt = Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
    if (dt !== 0) return dt;
    return a.planId < b.planId ? -1 : a.planId > b.planId ? 1 : 0;
  });

  // Global total BEFORE slicing — never the current page's length.
  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pageCount, Math.max(1, Math.floor(filters.page ?? 1)));
  const start = (page - 1) * pageSize;
  const pageItems = filtered.slice(start, start + pageSize);

  return {
    items: pageItems,
    total,
    page,
    pageSize,
    pageCount,
    filters: { role, year, world },
    facets: { years, worlds },
  };
}
