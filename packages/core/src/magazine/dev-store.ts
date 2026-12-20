/**
 * In-memory Magazine store for LOCAL DEVELOPMENT when no database is available.
 *
 * Mirrors the plan dev-store: ONLY active when `isDevNoDbMode()` is true
 * (non-production + AUTH_DEV_MODE=1). Production always uses the real DB.
 * Lives on globalThis so it survives hot reloads. No PII, no money.
 */
import { isDevNoDbMode } from "../dev-mode";

export interface DevMagazineVersion {
  id: string;
  articleId: string;
  versionNo: number;
  bodyHtml: string;
  createdBy: string;
  reviewNote: string | null;
  internalNote: string | null;
  createdAt: number;
}

export interface DevMagazineArticle {
  id: string;
  authorId: string;
  slug: string;
  contentType: string;
  origin: string;
  mediaFormat: string;
  status: string;
  audience: string;
  isSponsored: boolean;
  sponsorName: string | null;
  title: string;
  lead: string | null;
  coverCredit: string | null;
  world: string | null;
  city: string | null;
  topic: string | null;
  readingMinutes: number | null;
  /** Live version served to readers (spec §7: stays live until the next is approved). */
  currentVersionId: string | null;
  /** Newer version awaiting review while the current one stays live. */
  pendingVersionId: string | null;
  planIdeaTitle: string | null;
  planIdeaWorld: string | null;
  planIdeaDescription: string | null;
  publishedAt: number | null;
  scheduledFor: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface DevShowcaseSlot {
  id: string;
  slotKey: string;
  articleId: string;
  source: string;
  priority: number;
  isActive: boolean;
  updatedBy: string;
  updatedAt: number;
}

/** League lifecycle (spec §9 «مراحل لیگ»). */
export type LeagueStage =
  | "draft"
  | "registration"
  | "active"
  | "submission_closed"
  | "judging"
  | "appeal"
  | "final"
  | "archived";

/** A mission (مأموریت) — a scored challenge inside a league season. */
export interface DevLeagueMission {
  id: string;
  title: string;
  description: string;
  points: number;
  /** Cap: max points a member can earn for this mission per day. */
  maxPerDay: number;
}

/** Versioned rules of a league season (spec §9 «قواعد هر فصل را نسخه‌بندی کن»). */
export interface DevLeagueRules {
  missions: DevLeagueMission[];
  /** Tie-break order (spec §9): active days, then earliest score time. */
  tieBreak: { activeDays: boolean; earliestScore: boolean };
}

/** Audit entry for a rules change (spec §9 «تغییر ضروری با ثبت دلیل»). */
export interface DevLeagueRuleChange {
  versionNo: number;
  reason: string;
  changedBy: string;
  changedAt: number;
  rules: DevLeagueRules;
}

export interface DevLeague {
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
  rules: DevLeagueRules;
  ruleChangeLog: DevLeagueRuleChange[];
  startsAt: number | null;
  endsAt: number | null;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

/** Individual/team membership in a league season. `teamId` null = فردی. */
export interface DevLeagueMember {
  id: string;
  leagueId: string;
  userId: string;
  teamId: string | null;
  /** Display pseudonym (demo only); null → derived «عضو ‹id›». */
  label: string | null;
  joinedAt: number;
}

export type SubmissionStatus = "pending" | "approved" | "rejected";

/**
 * A member's work submitted against one mission (اثر ارسالی). Private evidence
 * (to judges) and the public payload (published version) are SEPARATE — spec §9
 * «ارسال مدرک خصوصی به داور و انتشار عمومی آن را تفکیک کن».
 */
export interface DevLeagueSubmission {
  id: string;
  leagueId: string;
  missionId: string;
  userId: string;
  title: string;
  description: string | null;
  privateEvidence: string | null;
  publicPayload: string | null;
  status: SubmissionStatus;
  judgeId: string | null;
  judgeNote: string | null;
  rejectionReason: string | null;
  /** Unique operation id (idempotency) — spec §9 «شناسه یکتای عملیات». */
  opKey: string;
  createdAt: number;
  reviewedAt: number | null;
}

/** Append-only score ledger entry (دفتر امتیاز). Reverse is a soft flip, never a delete. */
export interface DevLeagueScore {
  id: string;
  leagueId: string;
  userId: string;
  missionId: string;
  submissionId: string | null;
  points: number;
  opKey: string;
  reason: string | null;
  recordedBy: string;
  reversed: boolean;
  reversedBy: string | null;
  reversedReason: string | null;
  reversedAt: number | null;
  createdAt: number;
}

export type AppealStatus = "open" | "upheld" | "dismissed";

export interface DevLeagueAppeal {
  id: string;
  leagueId: string;
  submissionId: string;
  userId: string;
  reason: string;
  status: AppealStatus;
  createdAt: number;
}

/** Final-result badge (نشان) — keyed so it is never duplicated (spec §9). */
export interface DevLeagueBadge {
  id: string;
  leagueId: string;
  userId: string;
  badgeKey: string;
  title: string;
  awardedAt: number;
}

export interface DevConversionEvent {
  id: string;
  articleId: string;
  userId: string;
  event: string;
  planId: string | null;
  createdAt: number;
}

/** Media-cycle readiness (spec §8): a video is never publishable until ready. */
export type MediaStatus = "uploading" | "processing" | "ready" | "failed";

export type VideoKind = "short" | "long";
export type VideoOrientation = "vertical" | "landscape";

export interface DevVideo {
  id: string;
  slug: string;
  kind: VideoKind;
  orientation: VideoOrientation;
  title: string;
  /** Short caption line shown under the title (shorts). */
  caption: string | null;
  creatorId: string;
  mediaStatus: MediaStatus;
  /** Transcoding/upload result — only non-null when `ready`. */
  mediaUrl: string | null;
  posterUrl: string | null;
  durationSec: number | null;
  /** Editable subtitle track URL — optional. */
  captionsUrl: string | null;
  published: boolean;
  isSponsored: boolean;
  sponsorName: string | null;
  /** Optional linked plan / league (spec §8 «اقدام مرتبط با پلن یا لیگ»). */
  planId: string | null;
  leagueId: string | null;
  publishedAt: number | null;
  retryCount: number;
  failedReason: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Private-sharing scope of a memory (spec §7 «تنظیم مخاطب»). */
export type MemoryAudience = "me" | "friends" | "plan" | "group" | "public";

/** Lifecycle: private-first → (submit) → (review) → published | rejected → (revoke). */
export type MemoryStatus = "private" | "submitted" | "published" | "rejected" | "revoked";

export interface DevMemoryMedia {
  kind: "photo" | "video";
  url: string;
}

/**
 * Stored bytes for a memory photo (PR10). The original is EXIF-stripped and a
 * derived thumbnail is kept alongside it. Both are served ONLY through the
 * live-gated media route — never from a static path — so revoking consent
 * closes the original, the thumbnail, and any previously shared link at once.
 */
export interface DevMemoryMediaBlob {
  memoryId: string;
  data: Buffer;
  mime: string;
  thumbData: Buffer;
  thumbMime: string;
  createdAt: number;
}

/**
 * A personal memory (spec §7 «استودیوی خاطره»).
 *
 * PRIVATE-first by construction: `title`/`body`/`media` are the owner's private
 * copy. The public version is a SEPARATE consent snapshot (`publicTitle`,
 * `publicBody`, `publicMedia`) recorded only when the owner explicitly submits
 * for magazine publication. Editing the private copy never touches the public
 * snapshot; revoking consent removes the public version from reads.
 */
export interface DevMemory {
  id: string;
  authorId: string;
  title: string;
  body: string;
  media: DevMemoryMedia[];
  planId: string | null;
  audience: MemoryAudience;
  groupId: string | null;
  status: MemoryStatus;
  /** Consent snapshot (public version) — null until first submit. */
  publicTitle: string | null;
  publicBody: string | null;
  publicMedia: DevMemoryMedia[];
  /** Increments on each submit; the "version id" recorded with consent. */
  consentVersionNo: number;
  consentAt: number | null;
  publishedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

interface DevMagazineStore {
  articles: Map<string, DevMagazineArticle>;
  versions: Map<string, DevMagazineVersion>;
  showcase: Map<string, DevShowcaseSlot>;
  leagues: Map<string, DevLeague>;
  conversions: Map<string, DevConversionEvent>;
  videos: Map<string, DevVideo>;
  memories: Map<string, DevMemory>;
  /** mediaId → stored photo bytes (original + thumbnail). */
  memoryMediaBlobs: Map<string, DevMemoryMediaBlob>;
  leagueMembers: Map<string, DevLeagueMember>;
  leagueSubmissions: Map<string, DevLeagueSubmission>;
  leagueScores: Map<string, DevLeagueScore>;
  leagueAppeals: Map<string, DevLeagueAppeal>;
  leagueBadges: Map<string, DevLeagueBadge>;
  /** dedupe key → true (articleId:userId:event) */
  conversionKeys: Set<string>;
  /** idempotency: published (articleId:versionId) → true */
  publishedKeys: Set<string>;
  /** idempotency: published video (videoId) → true */
  publishedVideoKeys: Set<string>;
  /** idempotency: submission opKey → true */
  submissionKeys: Set<string>;
  /** idempotency: score opKey → true */
  scoreKeys: Set<string>;
}

const g = globalThis as unknown as { __planchieDevMagazineStore?: DevMagazineStore };

function store(): DevMagazineStore {
  if (!g.__planchieDevMagazineStore) {
    g.__planchieDevMagazineStore = {
      articles: new Map(),
      versions: new Map(),
      showcase: new Map(),
      leagues: new Map(),
      conversions: new Map(),
      videos: new Map(),
      memories: new Map(),
      memoryMediaBlobs: new Map(),
      leagueMembers: new Map(),
      leagueSubmissions: new Map(),
      leagueScores: new Map(),
      leagueAppeals: new Map(),
      leagueBadges: new Map(),
      conversionKeys: new Set(),
      publishedKeys: new Set(),
      publishedVideoKeys: new Set(),
      submissionKeys: new Set(),
      scoreKeys: new Set(),
    };
  } else {
    // HMR safety: the store materializes once on globalThis and survives hot
    // reloads, so fields added in later iterations can be absent on a
    // long-lived dev-server instance. Backfill them instead of crashing.
    const s = g.__planchieDevMagazineStore;
    if (!s.videos) s.videos = new Map();
    if (!s.memories) s.memories = new Map();
    if (!s.memoryMediaBlobs) s.memoryMediaBlobs = new Map();
    if (!s.publishedVideoKeys) s.publishedVideoKeys = new Set();
    if (!s.leagueMembers) s.leagueMembers = new Map();
    if (!s.leagueSubmissions) s.leagueSubmissions = new Map();
    if (!s.leagueScores) s.leagueScores = new Map();
    if (!s.leagueAppeals) s.leagueAppeals = new Map();
    if (!s.leagueBadges) s.leagueBadges = new Map();
    if (!s.submissionKeys) s.submissionKeys = new Set();
    if (!s.scoreKeys) s.scoreKeys = new Set();
  }
  return g.__planchieDevMagazineStore;
}

export function isDevMagazineMode(): boolean {
  return isDevNoDbMode();
}

/** Drop the in-memory store entirely (tests). Lazily re-materialized on next use. */
export function devResetMagazineStore(): void {
  g.__planchieDevMagazineStore = undefined;
}

export function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export const devMagazineStore = {
  get articles() {
    return store().articles;
  },
  get versions() {
    return store().versions;
  },
  get showcase() {
    return store().showcase;
  },
  get leagues() {
    return store().leagues;
  },
  get conversions() {
    return store().conversions;
  },
  get videos() {
    return store().videos;
  },
  get memories() {
    return store().memories;
  },
  get memoryMediaBlobs() {
    return store().memoryMediaBlobs;
  },
  get leagueMembers() {
    return store().leagueMembers;
  },
  get leagueSubmissions() {
    return store().leagueSubmissions;
  },
  get leagueScores() {
    return store().leagueScores;
  },
  get leagueAppeals() {
    return store().leagueAppeals;
  },
  get leagueBadges() {
    return store().leagueBadges;
  },
  conversionKeys: {
    has(k: string) {
      return store().conversionKeys.has(k);
    },
    add(k: string) {
      store().conversionKeys.add(k);
    },
  },
  publishedKeys: {
    has(k: string) {
      return store().publishedKeys.has(k);
    },
    add(k: string) {
      store().publishedKeys.add(k);
    },
  },
  publishedVideoKeys: {
    has(k: string) {
      return store().publishedVideoKeys.has(k);
    },
    add(k: string) {
      store().publishedVideoKeys.add(k);
    },
  },
  submissionKeys: {
    has(k: string) {
      return store().submissionKeys.has(k);
    },
    add(k: string) {
      store().submissionKeys.add(k);
    },
  },
  scoreKeys: {
    has(k: string) {
      return store().scoreKeys.has(k);
    },
    add(k: string) {
      store().scoreKeys.add(k);
    },
  },
};
