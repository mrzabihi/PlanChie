import { isDevNoDbMode } from "../dev-mode";
import { devListAllStamps, devEarnStamp } from "./dev-store";
import { devListAllIssuedStamps } from "./issued-store";
import { getPlan } from "../plan/get-plan.usecase";
import type { PassportStamp } from "./types";

/**
 * Passport ADMIN readmodel (J4 oversight — the cross-user stamp ledger).
 *
 * The member-facing `listStamps` is owner-scoped by construction (privacy by
 * default, non-negotiable #7). This is the single privilege boundary that
 * crosses it: it reads the WHOLE ledger, so it must only ever be reached from
 * a role-gated admin surface (the web layer enforces `role === "admin"` before
 * these run). It returns facts only — stamps are earned records and there is no
 * admin "create/delete" that would fabricate a stamp.
 */

export interface PassportAdminRow {
  userId: string;
  planId: string;
  world: string | null;
  earnedAt: string;
}

export interface PassportAdminSnapshot {
  asOf: string;
  totalStamps: number;
  distinctUsers: number;
  rows: PassportAdminRow[];
}

function toRow(s: PassportStamp): PassportAdminRow {
  return { userId: s.userId, planId: s.planId, world: s.world, earnedAt: s.earnedAt };
}

/**
 * Aggregate the full stamp ledger for the admin panel. Dev/no-DB mode reads the
 * in-memory store; the real DB read is wired in the DB phase (CI) and returns
 * an empty ledger here rather than fabricating rows.
 */
export async function listPassportStampsForAdmin(now: Date = new Date()): Promise<PassportAdminSnapshot> {
  if (!isDevNoDbMode()) return { asOf: now.toISOString(), totalStamps: 0, distinctUsers: 0, rows: [] };

  // Two dev stores exist: the demo ledger (`dev-store`) and the REAL issued
  // stamps written by the passport sync (`issued-store`). The admin ledger must
  // show real earned stamps, so we read the issued store first and fall back to
  // the demo rows. World is derived from the plan the stamp is tied to.
  const issued = devListAllIssuedStamps();
  const issuedRows: PassportAdminRow[] = await Promise.all(
    issued.map(async (s) => {
      const plan = s.planId ? await getPlan(s.planId) : null;
      return {
        userId: s.userId,
        planId: s.planId ?? "",
        world: plan?.world ?? s.city ?? null,
        earnedAt: s.issuedAt,
      };
    }),
  );

  const demoRows = devListAllStamps().map(toRow);
  const rows = [...issuedRows, ...demoRows];
  return {
    asOf: now.toISOString(),
    totalStamps: rows.length,
    distinctUsers: new Set(rows.map((r) => r.userId)).size,
    rows,
  };
}

/**
 * Dev-only demo seed so the admin panel is reviewable before any member earns a
 * real stamp. Idempotent (the (user, plan) key dedupes) and clearly a sample —
 * the UI badges the whole dev environment «نمونه/توسعه».
 */
export function seedPassportDemo(): void {
  if (!isDevNoDbMode()) return;
  const samples: Array<{ userId: string; planId: string; world: string | null; earnedAt: string }> = [
    { userId: "reader-demo", planId: "sample-plan-tehran-after-six", world: "شبانه", earnedAt: new Date(Date.now() - 2 * 86_400_000).toISOString() },
    { userId: "reader-demo", planId: "sample-plan-book-club", world: "فرهنگ", earnedAt: new Date(Date.now() - 86_400_000).toISOString() },
    { userId: "reader-2-demo", planId: "sample-plan-book-club", world: "فرهنگ", earnedAt: new Date(Date.now() - 6 * 3600_000).toISOString() },
  ];
  for (const s of samples) {
    const stamp: PassportStamp = { ...s };
    // Reuse the same idempotent earn path so a re-seed never duplicates.
    devEarnStamp(stamp);
  }
}
