/**
 * Challenge leagues (spec §9 «لیگ‌های چالشی»).
 *
 * A league is a SEASON with versioned rules (missions + tie-break), individual
 * or team membership, submitted works, judging, an append-only score ledger,
 * ranking, appeals and final badges.
 *
 * Invariants enforced here (spec §9):
 *  1. Rules are versioned; once the season has STARTED (stage ≥ active), a
 *     change requires a recorded `reason` (freeze + «تغییر ضروری با ثبت دلیل»).
 *  2. Joining is opt-in and only during `registration` / `active`.
 *  3. A submission carries SEPARATE private evidence (judges only) and a public
 *     payload; the public surface never leaks private evidence.
 *  4. Scores are append-only with a unique `opKey` (idempotent), a per-mission
 *     daily cap per member, and one score per submission. Reversal is a soft
 *     flip with a recorded reason — never a delete.
 *  5. A judge never reviews their own submission.
 *  6. Rank is DERIVED from the score ledger (total → active days → earliest
 *     score), full tie shares a rank. No admin/judge mutates rank directly.
 *  7. Final badges are idempotent (`badgeKey` unique per league+user) — no
 *     duplicate badge, and they are the link to the life passport.
 */
import { z } from "zod";
import { Errors } from "@planchie/shared";
import {
  devId,
  devMagazineStore,
  isDevMagazineMode,
  type DevLeague,
  type DevLeagueBadge,
  type DevLeagueMember,
  type DevLeagueRules,
  type DevLeagueScore,
  type DevLeagueSubmission,
  type LeagueStage,
} from "./dev-store";
import type { MagazineActor, MagazinePermission } from "./editorial.usecase";

function can(actor: MagazineActor, perm: MagazinePermission): boolean {
  return actor.permissions.includes(perm);
}

const STAGE_ORDER: LeagueStage[] = [
  "draft",
  "registration",
  "active",
  "submission_closed",
  "judging",
  "appeal",
  "final",
  "archived",
];

/** A league is "started" once registration closes and play begins. */
function hasStarted(league: DevLeague): boolean {
  return STAGE_ORDER.indexOf(league.stage) >= STAGE_ORDER.indexOf("active");
}

/** Calendar-day key in the league's timezone (for the daily mission cap). */
function dayKey(ts: number, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ts));
}

function memberOf(leagueId: string, userId: string): DevLeagueMember | null {
  for (const m of devMagazineStore.leagueMembers.values()) {
    if (m.leagueId === leagueId && m.userId === userId) return m;
  }
  return null;
}

function memberLabel(leagueId: string, userId: string): string {
  return memberOf(leagueId, userId)?.label ?? `عضو ${userId.slice(-4)}`;
}

// ── Input schemas ────────────────────────────────────────────────────────

const missionSchema = z.object({
  title: z.string().trim().min(1, "عنوان مأموریت لازم است").max(120),
  description: z.string().trim().max(500).default(""),
  points: z.number().int().min(1).max(1000),
  maxPerDay: z.number().int().min(1).max(100).default(1),
});

const rulesSchema = z.object({
  missions: z.array(missionSchema).min(1, "حداقل یک مأموریت لازم است").max(20),
  tieBreak: z
    .object({ activeDays: z.boolean(), earliestScore: z.boolean() })
    .default({ activeDays: true, earliestScore: true }),
});

export const createLeagueInput = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "نامک فقط حروف انگلیسی کوچک و خط تیره"),
  title: z.string().trim().min(3, "عنوان لیگ باید حداقل ۳ حرف باشد").max(160),
  description: z.string().trim().max(1000).optional(),
  goal: z.string().trim().max(500).optional(),
  coverUrl: z.string().trim().max(1000).optional(),
  prize: z.string().trim().max(300).optional(),
  eligibility: z.string().trim().max(500).optional(),
  judgingCriteria: z.string().trim().max(1000).optional(),
  timezone: z.string().trim().min(1).default("Asia/Tehran"),
  rules: rulesSchema,
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
});

export const changeLeagueRulesInput = z.object({
  leagueId: z.string().min(1),
  rules: rulesSchema,
  reason: z.string().trim().max(1000).optional(),
});

export const transitionLeagueStageInput = z.object({
  leagueId: z.string().min(1),
  stage: z.enum([
    "draft",
    "registration",
    "active",
    "submission_closed",
    "judging",
    "appeal",
    "final",
    "archived",
  ]),
});

export const joinLeagueInput = z.object({
  leagueId: z.string().min(1),
  teamId: z.string().min(1).optional(),
});

export const submitWorkInput = z.object({
  leagueId: z.string().min(1),
  missionId: z.string().min(1),
  title: z.string().trim().min(1, "عنوان اثر لازم است").max(160),
  description: z.string().trim().max(1000).optional(),
  privateEvidence: z.string().trim().max(5000).optional(),
  publicPayload: z.string().trim().max(5000).optional(),
  opKey: z.string().trim().min(1).max(200),
});

export const reviewSubmissionInput = z.object({
  submissionId: z.string().min(1),
  decision: z.enum(["approve", "reject"]),
  judgeNote: z.string().trim().max(1000).optional(),
  rejectionReason: z.string().trim().max(1000).optional(),
});

export const recordScoreInput = z.object({
  leagueId: z.string().min(1),
  userId: z.string().min(1),
  missionId: z.string().min(1),
  points: z.number().int().min(1).max(1000),
  submissionId: z.string().min(1).optional(),
  reason: z.string().trim().max(1000).optional(),
  opKey: z.string().trim().min(1).max(200),
});

export const reverseScoreInput = z.object({
  scoreId: z.string().min(1),
  reason: z.string().trim().min(1, "دلیل اصلاح معکوس لازم است").max(1000),
});

export const submitAppealInput = z.object({
  leagueId: z.string().min(1),
  submissionId: z.string().min(1),
  reason: z.string().trim().min(1, "دلیل اعتراض لازم است").max(1000),
});

export const finalizeLeagueInput = z.object({ leagueId: z.string().min(1) });

// ── Scoring helper (append-only ledger) ──────────────────────────────────

/** Assign stable ids to the input missions to produce stored `DevLeagueRules`. */
function materializeRules(rules: z.infer<typeof rulesSchema>): DevLeagueRules {
  return {
    missions: rules.missions.map((m) => ({ id: devId("lms"), ...m })),
    tieBreak: rules.tieBreak,
  };
}

function activeScores(leagueId: string): DevLeagueScore[] {
  return [...devMagazineStore.leagueScores.values()].filter(
    (s) => s.leagueId === leagueId && !s.reversed,
  );
}

interface AddScoreArgs {
  league: DevLeague;
  userId: string;
  missionId: string;
  points: number;
  submissionId: string | null;
  reason: string | null;
  recordedBy: string;
  opKey: string;
  onConflict: "throw" | "zero";
}

function addScore(args: AddScoreArgs): DevLeagueScore {
  const { league, userId, missionId, points, submissionId, reason, recordedBy, opKey, onConflict } =
    args;

  if (devMagazineStore.scoreKeys.has(opKey)) {
    // Idempotent: the same operation id returns the existing entry.
    const existing = [...devMagazineStore.leagueScores.values()].find((s) => s.opKey === opKey);
    if (existing) return existing;
  }

  const mission = league.rules.missions.find((m) => m.id === missionId);
  const scores = activeScores(league.id);
  const today = dayKey(Date.now(), league.timezone);

  const todayCount = scores.filter(
    (s) => s.userId === userId && s.missionId === missionId && dayKey(s.createdAt, league.timezone) === today,
  ).length;
  const alreadyScoredSubmission =
    submissionId != null && scores.some((s) => s.submissionId === submissionId);

  const capped = mission ? todayCount >= mission.maxPerDay : false;
  if ((capped || alreadyScoredSubmission) && onConflict === "throw") {
    throw Errors.validation({
      cap: alreadyScoredSubmission
        ? "این اثر قبلاً امتیاز گرفته است"
        : "سقف روزانهٔ این مأموریت برای این عضو پر شده است",
    });
  }

  const effectivePoints = capped || alreadyScoredSubmission ? 0 : points;
  const score: DevLeagueScore = {
    id: devId("lgs"),
    leagueId: league.id,
    userId,
    missionId,
    submissionId,
    points: effectivePoints,
    opKey,
    reason:
      effectivePoints === 0
        ? "به دلیل سقف روزانه/امتیاز تکراری، امتیازی ثبت نشد"
        : reason,
    recordedBy,
    reversed: false,
    reversedBy: null,
    reversedReason: null,
    reversedAt: null,
    createdAt: Date.now(),
  };

  devMagazineStore.leagueScores.set(score.id, score);
  devMagazineStore.scoreKeys.add(opKey);
  return score;
}

// ── Use-cases ────────────────────────────────────────────────────────────

/** Create a season (draft) — `league.manage`. Rules start at version 1. */
export async function createLeague(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; slug: string; rulesVersion: number }> {
  if (!can(actor, "league.manage")) throw Errors.forbidden();
  const parsed = createLeagueInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevMagazineMode()) {
    const now = Date.now();
    const league: DevLeague = {
      id: devId("lg"),
      slug: input.slug,
      title: input.title,
      description: input.description ?? null,
      goal: input.goal ?? null,
      coverUrl: input.coverUrl ?? null,
      prize: input.prize ?? null,
      eligibility: input.eligibility ?? null,
      judgingCriteria: input.judgingCriteria ?? null,
      timezone: input.timezone,
      stage: "draft",
      rulesVersion: 1,
      rules: materializeRules(input.rules),
      ruleChangeLog: [],
      startsAt: input.startsAt ? Date.parse(input.startsAt) : null,
      endsAt: input.endsAt ? Date.parse(input.endsAt) : null,
      createdBy: actor.userId,
      createdAt: now,
      updatedAt: now,
    };
    devMagazineStore.leagues.set(league.id, league);
    return { id: league.id, slug: league.slug, rulesVersion: 1 };
  }
  throw Errors.internal();
}

/**
 * Change rules (invariant #1): always versioned; after start a `reason` is
 * required and the change is recorded in the audit log.
 */
export async function changeLeagueRules(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; rulesVersion: number; requiresReason: boolean }> {
  if (!can(actor, "league.manage")) throw Errors.forbidden();
  const parsed = changeLeagueRulesInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId, rules, reason } = parsed.data;

  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");

    if (hasStarted(league) && !reason?.trim()) {
      throw Errors.validation({ reason: "پس از شروع فصل، تغییر قواعد نیاز به ثبت دلیل دارد" });
    }

    league.rulesVersion += 1;
    league.rules = materializeRules(rules);
    league.ruleChangeLog.push({
      versionNo: league.rulesVersion,
      reason: reason?.trim() || "تنظیم قواعد پیش از شروع",
      changedBy: actor.userId,
      changedAt: Date.now(),
      rules: league.rules,
    });
    league.updatedAt = Date.now();
    return { id: league.id, rulesVersion: league.rulesVersion, requiresReason: hasStarted(league) };
  }
  throw Errors.internal();
}

/** Advance the season stage (forward only). */
export async function transitionLeagueStage(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; stage: LeagueStage }> {
  if (!can(actor, "league.manage")) throw Errors.forbidden();
  const parsed = transitionLeagueStageInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId, stage } = parsed.data;

  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    if (STAGE_ORDER.indexOf(stage) <= STAGE_ORDER.indexOf(league.stage)) {
      throw Errors.validation({ stage: "مراحل لیگ فقط می‌توانند رو به جلو حرکت کنند" });
    }
    league.stage = stage;
    league.updatedAt = Date.now();
    return { id: league.id, stage };
  }
  throw Errors.internal();
}

/** Join a league (opt-in) during registration/active. Idempotent. */
export async function joinLeague(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ memberId: string; leagueId: string }> {
  if (!actor.userId) throw Errors.forbidden();
  const parsed = joinLeagueInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId, teamId } = parsed.data;

  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    if (league.stage !== "registration" && league.stage !== "active") {
      throw Errors.validation({ stage: "ثبت‌نام در این مرحله از لیگ بسته است" });
    }
    const existing = memberOf(leagueId, actor.userId);
    if (existing) return { memberId: existing.id, leagueId };

    const member: DevLeagueMember = {
      id: devId("lgm"),
      leagueId,
      userId: actor.userId,
      teamId: teamId ?? null,
      label: null,
      joinedAt: Date.now(),
    };
    devMagazineStore.leagueMembers.set(member.id, member);
    return { memberId: member.id, leagueId };
  }
  throw Errors.internal();
}

/** Submit work against a mission (member, active season). Idempotent via opKey. */
export async function submitWork(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: string }> {
  if (!actor.userId) throw Errors.forbidden();
  const parsed = submitWorkInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId, missionId, title, description, privateEvidence, publicPayload, opKey } =
    parsed.data;

  if (isDevMagazineMode()) {
    if (devMagazineStore.submissionKeys.has(opKey)) {
      const existing = [...devMagazineStore.leagueSubmissions.values()].find(
        (s) => s.opKey === opKey,
      );
      if (existing) return { id: existing.id, status: existing.status };
    }

    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    if (league.stage !== "active") throw Errors.validation({ stage: "ارسال اثر فقط در فصل فعال" });
    if (!memberOf(leagueId, actor.userId)) throw Errors.forbidden("ابتدا عضو لیگ شو");
    if (!league.rules.missions.some((m) => m.id === missionId)) {
      throw Errors.validation({ missionId: "مأموریت نامعتبر است" });
    }

    const submission: DevLeagueSubmission = {
      id: devId("lgsu"),
      leagueId,
      missionId,
      userId: actor.userId,
      title,
      description: description ?? null,
      privateEvidence: privateEvidence ?? null,
      publicPayload: publicPayload ?? null,
      status: "pending",
      judgeId: null,
      judgeNote: null,
      rejectionReason: null,
      opKey,
      createdAt: Date.now(),
      reviewedAt: null,
    };
    devMagazineStore.leagueSubmissions.set(submission.id, submission);
    devMagazineStore.submissionKeys.add(opKey);
    return { id: submission.id, status: "pending" };
  }
  throw Errors.internal();
}

/** Judge approves/rejects a submission (invariant #5: never one's own). */
export async function reviewSubmission(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: string }> {
  if (!can(actor, "league.judge")) throw Errors.forbidden();
  const parsed = reviewSubmissionInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { submissionId, decision, judgeNote, rejectionReason } = parsed.data;

  if (isDevMagazineMode()) {
    const submission = devMagazineStore.leagueSubmissions.get(submissionId);
    if (!submission) throw Errors.notFound("اثر پیدا نشد");
    if (submission.status !== "pending") {
      throw Errors.validation({ status: "فقط اثر در انتظار بررسی قابل داوری است" });
    }
    if (submission.userId === actor.userId) {
      throw Errors.validation({ judge: "داور نمی‌تواند اثر خودش را بررسی کند" });
    }
    if (decision === "reject" && !rejectionReason?.trim()) {
      throw Errors.validation({ rejectionReason: "دلیل رد لازم است" });
    }

    submission.status = decision === "approve" ? "approved" : "rejected";
    submission.judgeId = actor.userId;
    submission.judgeNote = judgeNote ?? null;
    submission.rejectionReason = rejectionReason ?? null;
    submission.reviewedAt = Date.now();

    if (decision === "approve") {
      const league = devMagazineStore.leagues.get(submission.leagueId);
      const mission = league?.rules.missions.find((m) => m.id === submission.missionId);
      if (league && mission) {
        addScore({
          league,
          userId: submission.userId,
          missionId: submission.missionId,
          points: mission.points,
          submissionId: submission.id,
          reason: `امتیاز مأموریت «${mission.title}»`,
          recordedBy: actor.userId,
          opKey: `sub_${submission.id}`,
          onConflict: "zero",
        });
      }
    }
    return { id: submission.id, status: submission.status };
  }
  throw Errors.internal();
}

/** Record/adjust a score (`league.score.adjust`). Enforces cap + single score. */
export async function recordScore(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; points: number }> {
  if (!can(actor, "league.score.adjust")) throw Errors.forbidden();
  const parsed = recordScoreInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId, userId, missionId, points, submissionId, reason, opKey } = parsed.data;

  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    if (!league.rules.missions.some((m) => m.id === missionId)) {
      throw Errors.validation({ missionId: "مأموریت نامعتبر است" });
    }
    const score = addScore({
      league,
      userId,
      missionId,
      points,
      submissionId: submissionId ?? null,
      reason: reason ?? null,
      recordedBy: actor.userId,
      opKey,
      onConflict: "throw",
    });
    return { id: score.id, points: score.points };
  }
  throw Errors.internal();
}

/** Reverse a score (append-only soft flip with reason) — `league.score.adjust`. */
export async function reverseScore(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; reversed: boolean }> {
  if (!can(actor, "league.score.adjust")) throw Errors.forbidden();
  const parsed = reverseScoreInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { scoreId, reason } = parsed.data;

  if (isDevMagazineMode()) {
    const score = devMagazineStore.leagueScores.get(scoreId);
    if (!score) throw Errors.notFound("امتیاز پیدا نشد");
    if (score.reversed) return { id: score.id, reversed: true };
    score.reversed = true;
    score.reversedBy = actor.userId;
    score.reversedReason = reason;
    score.reversedAt = Date.now();
    return { id: score.id, reversed: true };
  }
  throw Errors.internal();
}

/** Appeal a rejected submission during the appeal window (member, own work). */
export async function submitAppeal(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; status: string }> {
  if (!actor.userId) throw Errors.forbidden();
  const parsed = submitAppealInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId, submissionId, reason } = parsed.data;

  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    if (league.stage !== "appeal") {
      throw Errors.validation({ stage: "اعتراض فقط در بازهٔ اعتراض مجاز است" });
    }
    const submission = devMagazineStore.leagueSubmissions.get(submissionId);
    if (!submission || submission.userId !== actor.userId) {
      throw Errors.notFound("اثر پیدا نشد");
    }
    if (submission.status !== "rejected") {
      throw Errors.validation({ status: "فقط اثر ردشده قابل اعتراض است" });
    }
    const appeal = {
      id: devId("lga"),
      leagueId,
      submissionId,
      userId: actor.userId,
      reason,
      status: "open" as const,
      createdAt: Date.now(),
    };
    devMagazineStore.leagueAppeals.set(appeal.id, appeal);
    return { id: appeal.id, status: "open" };
  }
  throw Errors.internal();
}

/** Finalize the season and award idempotent badges — `league.result.finalize`. */
export async function finalizeLeague(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; stage: LeagueStage; badgesAwarded: number }> {
  if (!can(actor, "league.result.finalize")) throw Errors.forbidden();
  const parsed = finalizeLeagueInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { leagueId } = parsed.data;

  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    league.stage = "final";
    if (!league.endsAt) league.endsAt = Date.now();
    league.updatedAt = Date.now();

    const board = computeLeaderboard(league);
    const rankBadge: Record<number, { key: string; title: string }> = {
      1: { key: "champion", title: "قهرمان لیگ" },
      2: { key: "runner_up", title: "نایب‌قهرمان لیگ" },
      3: { key: "third", title: "مقام سوم لیگ" },
    };
    let awarded = 0;
    const ensureBadge = (userId: string, badgeKey: string, title: string) => {
      const dup = [...devMagazineStore.leagueBadges.values()].some(
        (b) => b.leagueId === league.id && b.userId === userId && b.badgeKey === badgeKey,
      );
      if (dup) return;
      const badge: DevLeagueBadge = {
        id: devId("lgb"),
        leagueId: league.id,
        userId,
        badgeKey,
        title,
        awardedAt: Date.now(),
      };
      devMagazineStore.leagueBadges.set(badge.id, badge);
      awarded += 1;
    };
    for (const row of board) {
      const rb = row.rank <= 3 ? rankBadge[row.rank] : null;
      if (rb) ensureBadge(row.userId, rb.key, rb.title);
      else ensureBadge(row.userId, "participation", "شرکت در لیگ");
    }
    return { id: league.id, stage: "final", badgesAwarded: awarded };
  }
  throw Errors.internal();
}

// ── Read models ──────────────────────────────────────────────────────────

export interface LeaderboardRow {
  rank: number;
  userId: string;
  label: string;
  totalPoints: number;
  activeDays: number;
  firstScoreAt: string | null;
}

export interface PublicLeagueView {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  goal: string | null;
  coverUrl: string | null;
  prize: string | null;
  eligibility: string | null;
  judgingCriteria: string | null;
  timezone: string;
  stage: LeagueStage;
  rulesVersion: number;
  missions: { id: string; title: string; description: string; points: number; maxPerDay: number }[];
  startsAt: string | null;
  endsAt: string | null;
  memberCount: number;
}

export interface LeagueDetailView extends PublicLeagueView {
  leaderboard: LeaderboardRow[];
  recentSubmissions: {
    id: string;
    title: string;
    publicPayload: string | null;
    label: string;
    createdAt: string;
  }[];
}

export interface MyLeagueView extends PublicLeagueView {
  isMember: boolean;
  myRank: number | null;
  myTotalPoints: number;
  myActiveDays: number;
  mySubmissions: {
    id: string;
    missionId: string;
    title: string;
    status: string;
    rejectionReason: string | null;
    judgeNote: string | null;
    createdAt: string;
  }[];
  myBadges: { title: string; badgeKey: string; awardedAt: string }[];
}

function toPublicView(league: DevLeague): PublicLeagueView {
  return {
    id: league.id,
    slug: league.slug,
    title: league.title,
    description: league.description,
    goal: league.goal,
    coverUrl: league.coverUrl,
    prize: league.prize,
    eligibility: league.eligibility,
    judgingCriteria: league.judgingCriteria,
    timezone: league.timezone,
    stage: league.stage,
    rulesVersion: league.rulesVersion,
    missions: league.rules.missions.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      points: m.points,
      maxPerDay: m.maxPerDay,
    })),
    startsAt: league.startsAt ? new Date(league.startsAt).toISOString() : null,
    endsAt: league.endsAt ? new Date(league.endsAt).toISOString() : null,
    memberCount: [...devMagazineStore.leagueMembers.values()].filter(
      (m) => m.leagueId === league.id,
    ).length,
  };
}

function computeLeaderboard(league: DevLeague): LeaderboardRow[] {
  const tz = league.timezone;
  const byUser = new Map<string, { total: number; days: Set<string>; first: number }>();
  for (const sc of activeScores(league.id)) {
    const e = byUser.get(sc.userId) ?? {
      total: 0,
      days: new Set<string>(),
      first: Number.POSITIVE_INFINITY,
    };
    e.total += sc.points;
    e.days.add(dayKey(sc.createdAt, tz));
    if (sc.createdAt < e.first) e.first = sc.createdAt;
    byUser.set(sc.userId, e);
  }
  const rows = [...byUser.entries()].map(([userId, e]) => ({
    userId,
    label: memberLabel(league.id, userId),
    totalPoints: e.total,
    activeDays: e.days.size,
    firstScoreAt: e.first === Number.POSITIVE_INFINITY ? null : new Date(e.first).toISOString(),
    _first: e.first,
  }));
  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (league.rules.tieBreak.activeDays && b.activeDays !== a.activeDays) {
      return b.activeDays - a.activeDays;
    }
    if (league.rules.tieBreak.earliestScore && a._first !== b._first) {
      return a._first - b._first;
    }
    return 0;
  });
  let prev: { total: number; days: number; first: number } | null = null;
  let rank = 0;
  return rows.map((r, i) => {
    const key = { total: r.totalPoints, days: r.activeDays, first: r._first };
    const tied =
      prev !== null &&
      key.total === prev.total &&
      key.days === prev.days &&
      key.first === prev.first;
    if (!tied) rank = i + 1;
    prev = key;
    return {
      rank,
      userId: r.userId,
      label: r.label,
      totalPoints: r.totalPoints,
      activeDays: r.activeDays,
      firstScoreAt: r.firstScoreAt,
    };
  });
}

/** Public league index — every season except drafts. */
export async function listPublicLeagues(): Promise<PublicLeagueView[]> {
  if (isDevMagazineMode()) {
    return [...devMagazineStore.leagues.values()]
      .filter((l) => l.stage !== "draft")
      .sort((a, b) => (b.startsAt ?? 0) - (a.startsAt ?? 0))
      .map(toPublicView);
  }
  return [];
}

/** Public league detail + leaderboard + recent approved (public-only) works. */
export async function getPublicLeague(slug: string): Promise<LeagueDetailView | null> {
  if (isDevMagazineMode()) {
    const league = [...devMagazineStore.leagues.values()].find((l) => l.slug === slug);
    if (!league || league.stage === "draft") return null;
    const recent = [...devMagazineStore.leagueSubmissions.values()]
      .filter((s) => s.leagueId === league.id && s.status === "approved" && s.publicPayload)
      .sort((a, b) => b.reviewedAt! - a.reviewedAt!)
      .slice(0, 8)
      .map((s) => ({
        id: s.id,
        title: s.title,
        publicPayload: s.publicPayload,
        label: memberLabel(league.id, s.userId),
        createdAt: new Date(s.createdAt).toISOString(),
      }));
    return { ...toPublicView(league), leaderboard: computeLeaderboard(league), recentSubmissions: recent };
  }
  return null;
}

/** Member's own view: personal progress + rank + own submissions + badges. */
export async function getMyLeague(userId: string, slug: string): Promise<MyLeagueView | null> {
  if (!userId) throw Errors.forbidden();
  if (isDevMagazineMode()) {
    const league = [...devMagazineStore.leagues.values()].find((l) => l.slug === slug);
    if (!league || league.stage === "draft") return null;
    const isMember = memberOf(league.id, userId) != null;
    const board = computeLeaderboard(league);
    const me = board.find((r) => r.userId === userId);
    const myScores = activeScores(league.id).filter((s) => s.userId === userId);
    const mySubmissions = [...devMagazineStore.leagueSubmissions.values()]
      .filter((s) => s.leagueId === league.id && s.userId === userId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((s) => ({
        id: s.id,
        missionId: s.missionId,
        title: s.title,
        status: s.status,
        rejectionReason: s.rejectionReason,
        judgeNote: s.judgeNote,
        createdAt: new Date(s.createdAt).toISOString(),
      }));
    const myBadges = [...devMagazineStore.leagueBadges.values()]
      .filter((b) => b.leagueId === league.id && b.userId === userId)
      .map((b) => ({ title: b.title, badgeKey: b.badgeKey, awardedAt: new Date(b.awardedAt).toISOString() }));
    return {
      ...toPublicView(league),
      isMember,
      myRank: me?.rank ?? null,
      myTotalPoints: myScores.reduce((n, s) => n + s.points, 0),
      myActiveDays: new Set(myScores.map((s) => dayKey(s.createdAt, league.timezone))).size,
      mySubmissions,
      myBadges,
    };
  }
  return null;
}

/** Judge queue — pending submissions with private evidence (judges only). */
export async function listPendingSubmissions(
  actor: MagazineActor,
  leagueId: string,
): Promise<
  {
    id: string;
    userId: string;
    label: string;
    missionTitle: string;
    title: string;
    description: string | null;
    privateEvidence: string | null;
    createdAt: string;
  }[]
> {
  if (!can(actor, "league.judge")) throw Errors.forbidden();
  if (isDevMagazineMode()) {
    const league = devMagazineStore.leagues.get(leagueId);
    if (!league) throw Errors.notFound("لیگ پیدا نشد");
    return [...devMagazineStore.leagueSubmissions.values()]
      .filter((s) => s.leagueId === leagueId && s.status === "pending")
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((s) => ({
        id: s.id,
        userId: s.userId,
        label: memberLabel(leagueId, s.userId),
        missionTitle: league.rules.missions.find((m) => m.id === s.missionId)?.title ?? "",
        title: s.title,
        description: s.description,
        privateEvidence: s.privateEvidence,
        createdAt: new Date(s.createdAt).toISOString(),
      }));
  }
  return [];
}

// ── Dev demo seed ────────────────────────────────────────────────────────

/**
 * League demo seed — DEV MODE ONLY, idempotent.
 *
 * «شهرم از نگاه من», an active 14-day season with the three spec missions
 * (10/15/20 points) and a non-empty leaderboard demonstrating the active-days
 * tie-break. Everything is «نمونه». The logged-in user's own list starts empty.
 */
export function seedLeagueDemo(): void {
  if (!isDevMagazineMode()) return;
  const s = devMagazineStore;
  if (s.leagues.size > 0) return;

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const missionA = {
    id: devId("lms"),
    title: "کشف مکان تازه و ثبت روایت",
    description: "یک مکان تازه در شهر پیدا کن و روایت تأییدشده‌اش را ثبت کن.",
    points: 10,
    maxPerDay: 1,
  };
  const missionB = {
    id: devId("lms"),
    title: "ویدئوی کوتاه مرتبط",
    description: "یک ویدئوی کوتاه مرتبط با تجربه بساز و بفرست.",
    points: 15,
    maxPerDay: 1,
  };
  const missionC = {
    id: devId("lms"),
    title: "پلن گروهی انجام‌شده",
    description: "یک پلن گروهی واقعی انجام بده و گزارش تأییدشده بده.",
    points: 20,
    maxPerDay: 1,
  };

  const league: DevLeague = {
    id: devId("lg"),
    slug: "my-city-through-my-eyes",
    title: "شهرم از نگاه من",
    description: "فصل چهارده‌روزه برای روایت تجربه‌های واقعی از شهر — نمونهٔ توسعه.",
    goal: "شهر را از نگاه خودت ثبت کن؛ مکان، ویدئو یا پلن گروهی.",
    coverUrl: null,
    prize: "چاپ روایت برگزیده در مجلهٔ پلن‌چیه؟",
    eligibility: "همهٔ اعضای پلن‌چیه؟ می‌توانند شرکت کنند.",
    judgingCriteria: "اصالت روایت، کیفیت ثبت و ارتباط با مأموریت.",
    timezone: "Asia/Tehran",
    stage: "active",
    rulesVersion: 1,
    rules: {
      missions: [missionA, missionB, missionC],
      tieBreak: { activeDays: true, earliestScore: true },
    },
    ruleChangeLog: [],
    startsAt: now - 3 * day,
    endsAt: now + 11 * day,
    createdBy: "admin_demo",
    createdAt: now - 4 * day,
    updatedAt: now - 3 * day,
  };
  s.leagues.set(league.id, league);

  const members: Array<[string, string]> = [
    ["member_ali", "علی"],
    ["member_mahsa", "مهسا"],
    ["member_sara", "سارا"],
  ];
  for (const [userId, label] of members) {
    const m: DevLeagueMember = {
      id: devId("lgm"),
      leagueId: league.id,
      userId,
      teamId: null,
      label,
      joinedAt: now - 3 * day,
    };
    s.leagueMembers.set(m.id, m);
  }

  // Submissions + scores (approved), demonstrating the leaderboard + tie-break.
  interface SeedWork {
    userId: string;
    mission: { id: string; title: string; points: number };
    daysAgo: number;
    title: string;
    payload: string;
  }
  const works: SeedWork[] = [
    // ali — 35 points (20 + 15), 2 active days → rank 1
    { userId: "member_ali", mission: missionC, daysAgo: 2, title: "پلن گروهی پارک", payload: "یک پلن گروهی واقعی در پارک اجرا کردیم. (نمونه)" },
    { userId: "member_ali", mission: missionB, daysAgo: 1, title: "ویدئوی کوتاه مسیر", payload: "ویدئوی کوتاه از مسیر قدم‌زدن. (نمونه)" },
    // mahsa — 25 points (10 + 15), 2 active days → rank 2 (beats sara on days)
    { userId: "member_mahsa", mission: missionA, daysAgo: 3, title: "مکان تازه: کتاب‌فروشی", payload: "یک کتاب‌فروشی تازه پیدا کردم. (نمونه)" },
    { userId: "member_mahsa", mission: missionB, daysAgo: 2, title: "ویدئوی کوتاه غروب", payload: "ویدئوی کوتاه از غروب شهر. (نمونه)" },
    // sara — 25 points (10 + 15), 1 active day → rank 3
    { userId: "member_sara", mission: missionA, daysAgo: 2, title: "مکان تازه: کافه", payload: "یک کافهٔ تازه ثبت کردم. (نمونه)" },
    { userId: "member_sara", mission: missionB, daysAgo: 2, title: "ویدئوی کوتاه بازار", payload: "ویدئوی کوتاه از بازار. (نمونه)" },
  ];
  for (const w of works) {
    const submission: DevLeagueSubmission = {
      id: devId("lgsu"),
      leagueId: league.id,
      missionId: w.mission.id,
      userId: w.userId,
      title: w.title,
      description: null,
      privateEvidence: "مدرک خصوصی برای داور — نمونهٔ توسعه.",
      publicPayload: w.payload,
      status: "approved",
      judgeId: "judge_demo",
      judgeNote: "تأیید شد.",
      rejectionReason: null,
      opKey: `seed_${w.userId}_${w.mission.id}`,
      createdAt: now - w.daysAgo * day - 60 * 60 * 1000,
      reviewedAt: now - w.daysAgo * day,
    };
    s.leagueSubmissions.set(submission.id, submission);
    const score: DevLeagueScore = {
      id: devId("lgs"),
      leagueId: league.id,
      userId: w.userId,
      missionId: w.mission.id,
      submissionId: submission.id,
      points: w.mission.points,
      opKey: `sub_${submission.id}`,
      reason: `امتیاز مأموریت «${w.mission.title}»`,
      recordedBy: "judge_demo",
      reversed: false,
      reversedBy: null,
      reversedReason: null,
      reversedAt: null,
      createdAt: now - w.daysAgo * day,
    };
    s.leagueScores.set(score.id, score);
  }
}
