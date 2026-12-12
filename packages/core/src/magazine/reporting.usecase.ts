/**
 * Magazine report builder (spec §10 «پنل مدیریت کل محصول» + §12 «گزارش‌ساز،
 * رفتار مشتری و قواعد نسخه‌دار»).
 *
 * This is the ADMIN read-model. It aggregates only what the dev magazine store
 * can compute HONESTLY — every count is derived from real records. Domains whose
 * event pipeline does not exist yet (unique readers → the attribution
 * denominator; sales/finance) are surfaced as explicit "no data" / "not yet",
 * never as a fabricated zero. The four metric states (spec §10):
 *
 *   - `data`         — the source has records and this value is non-zero.
 *   - `zero`         — the source has records but this count is genuinely 0.
 *   - `no_data`      — the source has no records at all (nothing to report).
 *   - `error`        — a computation threw (reserved; the dev store is sync).
 *   - `no_permission`— the actor may not see this (never set here: admin-only).
 *
 * The conversion denominator is the honest caveat (spec §12): `uniqueReaders` is
 * currently estimated from attributable plan-creator events, because there is no
 * read/view event store yet. The formula is stated verbatim so the number is
 * never mistaken for a hard fact. The attribution window is a bounded,
 * configurable parameter.
 */
import { devMagazineStore, isDevMagazineMode } from "./dev-store";
import { getConversionReport } from "./showcase-conversion.usecase";

export type MetricState = "data" | "zero" | "no_data" | "error" | "no_permission";

export interface AdminMetric {
  key: string;
  label: string;
  value: number;
  unit: string | null;
  state: MetricState;
}

export interface AdminMetricGroup {
  key: string;
  label: string;
  /** Brand color token used by the admin UI (status colors, not fabrications). */
  color: "gold" | "coral" | "blue" | "green" | "accent" | "neutral";
  metrics: AdminMetric[];
}

export interface AttentionItem {
  kind: "article_review" | "video_failed" | "memory_review" | "league_appeal";
  label: string;
  detail: string;
  href: string;
  createdAt: string;
}

export interface ConversionRow {
  articleId: string;
  articleTitle: string;
  uniqueReaders: number;
  draftCreators: number;
  planPublishers: number;
  conversionRatePct: number | null;
  windowDays: number;
  windowComplete: boolean;
  note: string | null;
}

export interface EditorialRow {
  slug: string;
  title: string;
  status: string;
  world: string | null;
  versionNo: number;
  updatedAt: string;
}

export interface LeagueRow {
  slug: string;
  title: string;
  stage: string;
  rulesVersion: number;
  memberCount: number;
  pendingSubmissions: number;
  totalPoints: number;
}

export interface VideoRow {
  slug: string;
  title: string;
  kind: string;
  mediaStatus: string;
  published: boolean;
  retryCount: number;
  failedReason: string | null;
}

/** Aggregated-only memory breakdown (spec §12: private memories are counts, never text). */
export interface MemoryStatusCount {
  status: string;
  count: number;
}

export interface AdminReport {
  asOf: string;
  attributionWindowDays: number;
  attention: AttentionItem[];
  groups: AdminMetricGroup[];
  conversion: ConversionRow[];
  editorial: EditorialRow[];
  leagues: LeagueRow[];
  videos: VideoRow[];
  memoryStatus: MemoryStatusCount[];
}

function metricState(value: number, domainHasRecords: boolean): MetricState {
  if (!domainHasRecords) return "no_data";
  return value === 0 ? "zero" : "data";
}

function m(
  key: string,
  label: string,
  value: number,
  domainHasRecords: boolean,
  unit: string | null = null,
): AdminMetric {
  return { key, label, value, unit, state: metricState(value, domainHasRecords) };
}

/**
 * Build the full admin report from the dev magazine store. Safe to call in
 * production (returns an empty-but-honest report: every group `no_data`, empty
 * attention) — the real DB read-models land in a later phase.
 */
export async function buildAdminReport(attributionWindowDays = 7): Promise<AdminReport> {
  const asOf = new Date().toISOString();
  if (!isDevMagazineMode()) {
    return {
      asOf,
      attributionWindowDays,
      attention: [],
      groups: [],
      conversion: [],
      editorial: [],
      leagues: [],
      videos: [],
      memoryStatus: [],
    };
  }

  const s = devMagazineStore;
  const articles = [...s.articles.values()];
  const videos = [...s.videos.values()];
  const memories = [...s.memories.values()];
  const leagues = [...s.leagues.values()];
  const submissions = [...s.leagueSubmissions.values()];
  const scores = [...s.leagueScores.values()];
  const appeals = [...s.leagueAppeals.values()];
  const badges = [...s.leagueBadges.values()];

  // ── Attention queue ("امروز به رسیدگی نیاز دارد") ──────────────────────
  const attention: AttentionItem[] = [];

  for (const a of articles) {
    if (a.status === "submitted" || a.pendingVersionId !== null) {
      attention.push({
        kind: "article_review",
        label: "مطلب در انتظار بررسی",
        detail: a.title,
        href: "/admin/magazine",
        createdAt: new Date(a.updatedAt).toISOString(),
      });
    }
  }
  for (const v of videos) {
    if (v.mediaStatus === "failed") {
      attention.push({
        kind: "video_failed",
        label: "ویدئوی ناموفق در پردازش",
        detail: v.title,
        href: "/admin/reports#video",
        createdAt: new Date(v.updatedAt).toISOString(),
      });
    }
  }
  for (const mm of memories) {
    if (mm.status === "submitted") {
      attention.push({
        kind: "memory_review",
        label: "خاطرهٔ در انتظار بررسی",
        detail: "نسخهٔ عمومی (بدون متن خصوصی)",
        href: "/admin/magazine",
        createdAt: new Date(mm.updatedAt).toISOString(),
      });
    }
  }
  for (const ap of appeals) {
    if (ap.status === "open") {
      attention.push({
        kind: "league_appeal",
        label: "اعتراض باز در لیگ",
        detail: "در انتظار رسیدگی داور",
        href: "/admin/reports#league",
        createdAt: new Date(ap.createdAt).toISOString(),
      });
    }
  }
  attention.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // ── Editorial group ────────────────────────────────────────────────────
  const hasArticles = articles.length > 0;
  const countByStatus = (status: string) => articles.filter((a) => a.status === status).length;
  const editorial: AdminMetricGroup = {
    key: "editorial",
    label: "تحریریه",
    color: "gold",
    metrics: [
      m("articles_total", "کل مطالب", articles.length, hasArticles),
      m("articles_published", "منتشرشده", countByStatus("published"), hasArticles),
      m("articles_review", "در انتظار بررسی", countByStatus("submitted") + articles.filter((a) => a.pendingVersionId !== null).length, hasArticles),
      m("articles_draft", "پیش‌نویس", countByStatus("draft"), hasArticles),
      m("articles_stopped", "متوقف‌شده", countByStatus("stopped"), hasArticles),
    ],
  };

  // ── Readers / conversion group ─────────────────────────────────────────
  const publishedArticles = articles.filter((a) => a.status === "published");
  const conversion: ConversionRow[] = [];
  for (const a of publishedArticles) {
    const report = await getConversionReport(a.id, attributionWindowDays);
    conversion.push({
      articleId: a.id,
      articleTitle: a.title,
      uniqueReaders: report.uniqueReaders,
      draftCreators: report.draftCreators,
      planPublishers: report.planPublishers,
      conversionRatePct: report.conversionRatePct,
      windowDays: report.windowDays,
      windowComplete: report.windowComplete,
      note: report.note,
    });
  }
  const hasConversion = publishedArticles.length > 0;
  const sumDraftCreators = conversion.reduce((n, c) => n + c.draftCreators, 0);
  const sumPlanPublishers = conversion.reduce((n, c) => n + c.planPublishers, 0);
  const readers: AdminMetricGroup = {
    key: "readers",
    label: "خوانندگان و تبدیل",
    color: "gold",
    metrics: [
      m("published_articles", "مطلب منتشرشده", publishedArticles.length, hasConversion),
      m("draft_creators", "سازندهٔ پیش‌نویس", sumDraftCreators, hasConversion),
      m("plan_publishers", "منتشرکنندهٔ پلن", sumPlanPublishers, hasConversion),
    ],
  };

  // ── Video group ────────────────────────────────────────────────────────
  const hasVideos = videos.length > 0;
  const countByMedia = (status: string) => videos.filter((v) => v.mediaStatus === status).length;
  const video: AdminMetricGroup = {
    key: "video",
    label: "ویدئو",
    color: "gold",
    metrics: [
      m("videos_total", "کل ویدئوها", videos.length, hasVideos),
      m("videos_ready", "آماده", countByMedia("ready"), hasVideos),
      m("videos_processing", "در حال پردازش", countByMedia("processing"), hasVideos),
      m("videos_failed", "ناموفق", countByMedia("failed"), hasVideos),
    ],
  };

  // ── Memory group (aggregated counts only — privacy) ────────────────────
  const hasMemories = memories.length > 0;
  const countByMemoryStatus = (status: string) => memories.filter((mm) => mm.status === status).length;
  const memory: AdminMetricGroup = {
    key: "memory",
    label: "خاطرات",
    color: "coral",
    metrics: [
      m("memories_total", "کل خاطرات", memories.length, hasMemories),
      m("memories_published", "منتشرشده", countByMemoryStatus("published"), hasMemories),
      m("memories_submitted", "در انتظار بررسی", countByMemoryStatus("submitted"), hasMemories),
      m("memories_private", "خصوصی", countByMemoryStatus("private"), hasMemories),
    ],
  };

  // ── League group ───────────────────────────────────────────────────────
  const hasLeagues = leagues.length > 0;
  const totalPoints = scores.filter((sc) => !sc.reversed).reduce((n, sc) => n + sc.points, 0);
  const league: AdminMetricGroup = {
    key: "league",
    label: "لیگ‌ها",
    color: "coral",
    metrics: [
      m("leagues_total", "کل فصل‌ها", leagues.length, hasLeagues),
      m("leagues_active", "فصل فعال", leagues.filter((l) => l.stage === "active").length, hasLeagues),
      m("league_members", "اعضا", [...s.leagueMembers.values()].length, hasLeagues),
      m("submissions_approved", "اثر تأییدشده", submissions.filter((su) => su.status === "approved").length, hasLeagues),
      m("appeals_open", "اعتراض باز", appeals.filter((ap) => ap.status === "open").length, hasLeagues),
      m("badges_awarded", "نشان اعطاشده", badges.length, hasLeagues),
      m("total_points", "امتیاز ثبت‌شده", totalPoints, hasLeagues),
    ],
  };

  // ── Drill-down rows ────────────────────────────────────────────────────
  const editorialRows: EditorialRow[] = articles
    .slice()
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((a) => {
      const versions = [...s.versions.values()]
        .filter((v) => v.articleId === a.id)
        .sort((x, y) => y.versionNo - x.versionNo);
      return {
        slug: a.slug,
        title: a.title,
        status: a.status,
        world: a.world,
        versionNo: versions[0]?.versionNo ?? 1,
        updatedAt: new Date(a.updatedAt).toISOString(),
      };
    });

  const leagueRows: LeagueRow[] = leagues
    .slice()
    .sort((a, b) => (b.startsAt ?? 0) - (a.startsAt ?? 0))
    .map((l) => {
      const members = [...s.leagueMembers.values()].filter((mm) => mm.leagueId === l.id);
      const lScores = scores.filter((sc) => sc.leagueId === l.id && !sc.reversed);
      const pending = submissions.filter((su) => su.leagueId === l.id && su.status === "pending");
      return {
        slug: l.slug,
        title: l.title,
        stage: l.stage,
        rulesVersion: l.rulesVersion,
        memberCount: members.length,
        pendingSubmissions: pending.length,
        totalPoints: lScores.reduce((n, sc) => n + sc.points, 0),
      };
    });

  const videoRows: VideoRow[] = videos
    .slice()
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((v) => ({
      slug: v.slug,
      title: v.title,
      kind: v.kind,
      mediaStatus: v.mediaStatus,
      published: v.published,
      retryCount: v.retryCount,
      failedReason: v.failedReason,
    }));

  const memoryStatus: MemoryStatusCount[] = (["private", "submitted", "published", "rejected", "revoked"] as const)
    .map((status) => ({ status, count: countByMemoryStatus(status) }))
    .filter((row) => row.count > 0);

  return {
    asOf,
    attributionWindowDays,
    attention,
    groups: [editorial, readers, video, memory, league],
    conversion,
    editorial: editorialRows,
    leagues: leagueRows,
    videos: videoRows,
    memoryStatus,
  };
}
