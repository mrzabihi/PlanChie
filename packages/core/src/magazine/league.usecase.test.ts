/**
 * League tests (PlanChie-Magazine-CLI.md §9 «لیگ‌های چالشی»).
 *
 * Invariants under test: versioned + frozen rules; opt-in join window; private
 * evidence / public payload separation; judge can't review own work; idempotent
 * + capped + append-only score ledger; derived ranking with tie-break and shared
 * rank; appeal window; idempotent final badges.
 */
import { describe, expect, it, beforeEach } from "vitest";
import {
  createLeague,
  changeLeagueRules,
  transitionLeagueStage,
  joinLeague,
  submitWork,
  reviewSubmission,
  recordScore,
  reverseScore,
  submitAppeal,
  finalizeLeague,
  listPendingSubmissions,
  getPublicLeague,
} from "./league.usecase";
import { devId, devMagazineStore } from "./dev-store";
import type { MagazineActor } from "./editorial.usecase";

const admin: MagazineActor = {
  userId: "u_admin",
  permissions: ["league.manage", "league.judge", "league.score.adjust", "league.result.finalize"],
};
const judge: MagazineActor = { userId: "u_judge", permissions: ["league.judge"] };
const memberA: MagazineActor = { userId: "u_member_a", permissions: [] };

const slug = () => `lg-${Math.random().toString(36).slice(2)}`;

const rules = () => ({
  missions: [
    { title: "مأموریت یک", description: "", points: 10, maxPerDay: 1 },
    { title: "مأموریت دو", description: "", points: 20, maxPerDay: 1 },
  ],
  tieBreak: { activeDays: true, earliestScore: true },
});

async function setupActiveLeague() {
  const created = await createLeague({ slug: slug(), title: "لیگ تست", rules: rules() }, admin);
  await transitionLeagueStage({ leagueId: created.id, stage: "registration" }, admin);
  await transitionLeagueStage({ leagueId: created.id, stage: "active" }, admin);
  const detail = await getPublicLeague(created.slug);
  const missions = detail!.missions;
  // `rules()` always defines exactly two missions, so the indices are safe.
  return { id: created.id, slug: created.slug, missions, m0: missions[0]!, m1: missions[1]! };
}

describe("league", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
  });

  it("rules are versioned and frozen after the season starts", async () => {
    const created = await createLeague({ slug: slug(), title: "لیگ قواعد", rules: rules() }, admin);
    expect(created.rulesVersion).toBe(1);

    // Pre-start: change without a reason is allowed and bumps the version.
    const v2 = await changeLeagueRules({ leagueId: created.id, rules: rules() }, admin);
    expect(v2.rulesVersion).toBe(2);

    await transitionLeagueStage({ leagueId: created.id, stage: "registration" }, admin);
    await transitionLeagueStage({ leagueId: created.id, stage: "active" }, admin);

    // Started: change without a recorded reason is rejected.
    await expect(
      changeLeagueRules({ leagueId: created.id, rules: rules() }, admin),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    // Started: change with a reason is recorded and versioned.
    const v3 = await changeLeagueRules(
      { leagueId: created.id, rules: rules(), reason: "اصلاح ضروری مأموریت" },
      admin,
    );
    expect(v3.rulesVersion).toBe(3);
  });

  it("only admins may create a league or finalize it", async () => {
    await expect(
      createLeague({ slug: slug(), title: "لیگ", rules: rules() }, memberA),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const created = await createLeague({ slug: slug(), title: "لیگ", rules: rules() }, admin);
    await expect(finalizeLeague({ leagueId: created.id }, memberA)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("joining is opt-in and only during registration or active", async () => {
    const created = await createLeague({ slug: slug(), title: "لیگ ثبت", rules: rules() }, admin);
    await expect(joinLeague({ leagueId: created.id }, memberA)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });

    await transitionLeagueStage({ leagueId: created.id, stage: "registration" }, admin);
    const joined = await joinLeague({ leagueId: created.id }, memberA);
    expect(joined.memberId).toBeTruthy();

    // Idempotent: joining again returns the same membership, not a duplicate.
    const again = await joinLeague({ leagueId: created.id }, memberA);
    expect(again.memberId).toBe(joined.memberId);
  });

  it("submission keeps private evidence judge-only and publishes the public payload", async () => {
    const { id, slug, m0 } = await setupActiveLeague();
    await joinLeague({ leagueId: id }, memberA);

    const sub = await submitWork(
      {
        leagueId: id,
        missionId: m0.id,
        title: "اثر من",
        privateEvidence: "SECRET-PRIVATE-EVIDENCE",
        publicPayload: "PUBLIC-PAYLOAD-OK",
        opKey: "ev-1",
      },
      memberA,
    );

    // Judge queue sees the private evidence.
    const pending = await listPendingSubmissions(judge, id);
    expect(pending.find((x) => x.id === sub.id)?.privateEvidence).toBe("SECRET-PRIVATE-EVIDENCE");

    // The public page never leaks it — pending work is also not yet public.
    const before = await getPublicLeague(slug);
    expect(before!.recentSubmissions.some((x) => x.id === sub.id)).toBe(false);
    expect(JSON.stringify(before)).not.toContain("SECRET-PRIVATE-EVIDENCE");

    await reviewSubmission({ submissionId: sub.id, decision: "approve" }, judge);
    const after = await getPublicLeague(slug);
    const recent = after!.recentSubmissions.find((x) => x.id === sub.id);
    expect(recent?.publicPayload).toBe("PUBLIC-PAYLOAD-OK");
    expect(JSON.stringify(after)).not.toContain("SECRET-PRIVATE-EVIDENCE");
  });

  it("a judge cannot review their own submission", async () => {
    const { id, m0 } = await setupActiveLeague();
    const selfJudge: MagazineActor = { userId: "u_self_judge", permissions: ["league.judge"] };
    await joinLeague({ leagueId: id }, selfJudge);
    const sub = await submitWork(
      { leagueId: id, missionId: m0.id, title: "کار خودم", opKey: "own-1" },
      selfJudge,
    );
    await expect(
      reviewSubmission({ submissionId: sub.id, decision: "approve" }, selfJudge),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("approving awards mission points with a daily cap (second work → 0 points)", async () => {
    const { id, slug, m0 } = await setupActiveLeague();
    await joinLeague({ leagueId: id }, memberA);

    const s1 = await submitWork(
      { leagueId: id, missionId: m0.id, title: "یک", opKey: "cap-1" },
      memberA,
    );
    const s2 = await submitWork(
      { leagueId: id, missionId: m0.id, title: "دو", opKey: "cap-2" },
      memberA,
    );
    await reviewSubmission({ submissionId: s1.id, decision: "approve" }, judge);
    await reviewSubmission({ submissionId: s2.id, decision: "approve" }, judge);

    const board = (await getPublicLeague(slug))!.leaderboard;
    const row = board.find((r) => r.userId === memberA.userId);
    expect(row?.totalPoints).toBe(10); // only the first score counted
  });

  it("the score ledger is idempotent by opKey and a submission scores once", async () => {
    const { id, m0, m1 } = await setupActiveLeague();
    await joinLeague({ leagueId: id }, memberA);
    const missionId = m0.id;

    const r1 = await recordScore(
      { leagueId: id, userId: memberA.userId, missionId, points: 10, opKey: "op-1" },
      admin,
    );
    // Same opKey → same entry, no duplicate.
    const r2 = await recordScore(
      { leagueId: id, userId: memberA.userId, missionId, points: 10, opKey: "op-1" },
      admin,
    );
    expect(r2.id).toBe(r1.id);

    // Second same-mission same-day → daily cap rejection.
    await expect(
      recordScore(
        { leagueId: id, userId: memberA.userId, missionId, points: 5, opKey: "op-2" },
        admin,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    // A submission scores once.
    const sub = await submitWork(
      { leagueId: id, missionId: m1.id, title: "اثر", opKey: "sub-1" },
      memberA,
    );
    await recordScore(
      {
        leagueId: id,
        userId: memberA.userId,
        missionId: m1.id,
        points: 20,
        submissionId: sub.id,
        opKey: "s-1",
      },
      admin,
    );
    await expect(
      recordScore(
        {
          leagueId: id,
          userId: memberA.userId,
          missionId: m1.id,
          points: 20,
          submissionId: sub.id,
          opKey: "s-2",
        },
        admin,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("reverseScore soft-flips the ledger with a reason and drops the total", async () => {
    const { id, slug, m0 } = await setupActiveLeague();
    await joinLeague({ leagueId: id }, memberA);

    const r = await recordScore(
      { leagueId: id, userId: memberA.userId, missionId: m0.id, points: 10, opKey: "rev-1" },
      admin,
    );
    await reverseScore({ scoreId: r.id, reason: "ثبت اشتباه" }, admin);

    const board = (await getPublicLeague(slug))!.leaderboard;
    expect(board.find((x) => x.userId === memberA.userId)).toBeUndefined();
  });

  it("rank is derived from the ledger: total → active days → earliest, full tie shares rank", async () => {
    const created = await createLeague({ slug: slug(), title: "لیگ تساوی", rules: rules() }, admin);
    await transitionLeagueStage({ leagueId: created.id, stage: "registration" }, admin);
    const leagueId = created.id;
    const day = 24 * 60 * 60 * 1000;
    const t0 = Date.now() - 3 * day;

    const addMember = (userId: string) =>
      devMagazineStore.leagueMembers.set(devId("lgm"), {
        id: devId("lgm"),
        leagueId,
        userId,
        teamId: null,
        label: null,
        joinedAt: t0,
      });
    const score = (userId: string, points: number, at: number) =>
      devMagazineStore.leagueScores.set(devId("lgs"), {
        id: devId("lgs"),
        leagueId,
        userId,
        missionId: "m",
        submissionId: null,
        points,
        opKey: `s-${userId}-${at}-${Math.random().toString(36).slice(2)}`,
        reason: null,
        recordedBy: "admin",
        reversed: false,
        reversedBy: null,
        reversedReason: null,
        reversedAt: null,
        createdAt: at,
      });

    for (const u of ["u1", "u2", "u3", "u4"]) addMember(u);
    score("u1", 30, t0);
    score("u1", 10, t0 + day);
    score("u2", 20, t0);
    score("u3", 20, t0);
    score("u4", 10, t0);
    score("u4", 10, t0 + day);

    const board = (await getPublicLeague(created.slug))!.leaderboard;
    const rankOf = (u: string) => board.find((r) => r.userId === u)!.rank;
    expect(rankOf("u1")).toBe(1); // 40 points
    expect(rankOf("u4")).toBe(2); // 20 points, 2 active days
    expect(rankOf("u2")).toBe(3); // 20 points, 1 day — tied with u3
    expect(rankOf("u3")).toBe(3); // shared rank
  });

  it("appeal is allowed only on a rejected own submission during the appeal window", async () => {
    const { id, m0 } = await setupActiveLeague();
    await joinLeague({ leagueId: id }, memberA);
    const sub = await submitWork(
      { leagueId: id, missionId: m0.id, title: "اثر", opKey: "ap-1" },
      memberA,
    );
    await reviewSubmission(
      { submissionId: sub.id, decision: "reject", rejectionReason: "کیفیت پایین" },
      judge,
    );

    // Active season → appeal not yet open.
    await expect(
      submitAppeal({ leagueId: id, submissionId: sub.id, reason: "اعتراض" }, memberA),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    for (const stage of ["submission_closed", "judging", "appeal"] as const) {
      await transitionLeagueStage({ leagueId: id, stage }, admin);
    }
    await submitAppeal({ leagueId: id, submissionId: sub.id, reason: "اعتراض" }, memberA); // ok
  });

  it("finalize awards idempotent badges — no duplicates on re-finalize", async () => {
    const { id, m0 } = await setupActiveLeague();
    await joinLeague({ leagueId: id }, memberA);
    const sub = await submitWork(
      { leagueId: id, missionId: m0.id, title: "اثر", opKey: "fin-1" },
      memberA,
    );
    await reviewSubmission({ submissionId: sub.id, decision: "approve" }, judge);

    const first = await finalizeLeague({ leagueId: id }, admin);
    expect(first.stage).toBe("final");
    expect(first.badgesAwarded).toBeGreaterThan(0);

    const second = await finalizeLeague({ leagueId: id }, admin);
    expect(second.badgesAwarded).toBe(0);
  });
});
