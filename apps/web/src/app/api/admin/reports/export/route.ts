import {
  buildAdminReport,
  buildCsv,
  seedMagazineDemo,
  seedVideoDemo,
  seedMemoryDemo,
  seedLeagueDemo,
} from "@planchie/core";
import type { CsvCell } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET /api/admin/reports/export?domain=conversion|editorial|league|video
 *
 * Admin-only CSV export (spec §12). The role is re-checked server-side, the
 * report is recomputed from the dev store, and the CSV is emitted with a UTF-8
 * BOM (correct Persian) and spreadsheet-injection neutralization.
 */

const DOMAINS = ["conversion", "editorial", "league", "video"] as const;
type Domain = (typeof DOMAINS)[number];

const iso = (d: string) => d;

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  if (user.role !== "admin") {
    return Response.json({ code: "FORBIDDEN", message_fa: "دسترسی مجاز نیست." }, { status: 403 });
  }

  const url = new URL(req.url);
  const domain = url.searchParams.get("domain") ?? "conversion";
  if (!(DOMAINS as readonly string[]).includes(domain)) {
    return Response.json({ code: "VALIDATION_FAILED", message_fa: "دامنهٔ نامعتبر." }, { status: 400 });
  }

  seedMagazineDemo();
  seedVideoDemo();
  seedMemoryDemo();
  seedLeagueDemo();
  const report = await buildAdminReport();

  let headers: string[];
  let rows: CsvCell[][];

  switch (domain as Domain) {
    case "conversion":
      headers = ["شناسه", "عنوان", "خوانندهٔ یکتا", "سازندهٔ پیش‌نویس", "منتشرکنندهٔ پلن", "نرخ تبدیل (٪)", "بازه (روز)", "کامل", "یادداشت"];
      rows = report.conversion.map((c) => [
        c.articleId,
        c.articleTitle,
        c.uniqueReaders,
        c.draftCreators,
        c.planPublishers,
        c.conversionRatePct,
        c.windowDays,
        c.windowComplete ? "بله" : "خیر",
        c.note ?? "",
      ]);
      break;
    case "editorial":
      headers = ["شناسه", "عنوان", "وضعیت", "جهان", "نسخه", "آخرین به‌روزرسانی"];
      rows = report.editorial.map((e) => [
        e.slug,
        e.title,
        e.status,
        e.world ?? "",
        e.versionNo,
        iso(e.updatedAt),
      ]);
      break;
    case "league":
      headers = ["شناسه", "فصل", "مرحله", "نسخهٔ قواعد", "اعضا", "اثر در انتظار", "امتیاز"];
      rows = report.leagues.map((l) => [
        l.slug,
        l.title,
        l.stage,
        l.rulesVersion,
        l.memberCount,
        l.pendingSubmissions,
        l.totalPoints,
      ]);
      break;
    case "video":
      headers = ["شناسه", "ویدئو", "نوع", "وضعیت رسانه", "منتشرشده", "تلاش مجدد", "دلیل خطا"];
      rows = report.videos.map((v) => [
        v.slug,
        v.title,
        v.kind,
        v.mediaStatus,
        v.published ? "بله" : "خیر",
        v.retryCount,
        v.failedReason ?? "",
      ]);
      break;
  }

  const csv = buildCsv(headers, rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="report-${domain}.csv"`,
    },
  });
}
