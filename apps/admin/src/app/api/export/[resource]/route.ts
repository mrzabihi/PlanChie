import { NextResponse } from "next/server";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgeGet } from "@/lib/admin/bridge";
import { toCsv, exportFilename, type CsvValue } from "@/lib/export/csv";
import { buildXlsx, type XlsxCell } from "@/lib/export/xlsx";

/**
 * GET /api/export/[resource]?format=csv|xlsx
 *
 * A single, permission-checked export endpoint for every admin table. It:
 *  - re-checks the admin session AND the resource's read permission server-side
 *    (never trusts the UI having hidden a button),
 *  - pulls the SAME data the page shows, through the bridge (single source of
 *    truth؛ no separate export query),
 *  - writes CSV (UTF-8 BOM) or a structured XLSX with a summary sheet,
 *  - neutralizes spreadsheet formula injection on every string cell.
 */

export const dynamic = "force-dynamic";

interface ResourceSpec {
  permission: AdminPermission;
  title: string;
  description: string;
  bridgePath: string;
  /** Map the bridge payload to a header row + data rows. */
  build: (data: unknown) => { headers: string[]; rows: CsvValue[][]; widths?: number[] };
}

const RESOURCES: Record<string, ResourceSpec> = {
  users: {
    permission: "admin.user.read",
    title: "گزارش کاربران",
    description: "فهرست کاربران پلتفرم (بدون دادهٔ حساس)",
    bridgePath: "/api/internal/admin/users",
    build: (data) => {
      const rows = (data as { rows: Array<Record<string, unknown>> }).rows ?? [];
      return {
        headers: ["شناسه", "نام نمایشی", "نقش", "وضعیت", "تلفن", "ایمیل", "تاریخ عضویت"],
        widths: [26, 24, 12, 10, 8, 8, 14],
        rows: rows.map((u) => [
          String(u.id ?? ""),
          String(u.displayName ?? ""),
          String(u.role ?? ""),
          String(u.status ?? ""),
          u.hasPhone ? "دارد" : "ندارد",
          u.hasEmail ? "دارد" : "ندارد",
          u.createdAt ? new Date(Number(u.createdAt)).toISOString() : "",
        ]),
      };
    },
  },
  plans: {
    permission: "admin.plan.read",
    title: "گزارش پلن‌ها",
    description: "فهرست پلن‌های پلتفرم با وضعیت و ظرفیت",
    bridgePath: "/api/internal/admin/plans",
    build: (data) => {
      const rows = (data as { rows: Array<Record<string, unknown>> }).rows ?? [];
      return {
        headers: ["شناسه", "عنوان", "وضعیت", "دنیا", "نمایش", "قیمت", "ظرفیت", "صندلی‌های پرشده", "شروع"],
        widths: [26, 30, 14, 14, 10, 14, 10, 14, 16],
        rows: rows.map((p) => [
          String(p.id ?? ""),
          String(p.title ?? ""),
          String(p.status ?? ""),
          String(p.world ?? ""),
          String(p.visibility ?? ""),
          p.priceModel === "free" ? "رایگان" : Number(p.amount ?? 0),
          p.capacity === null ? "نامحدود" : Number(p.capacity ?? 0),
          Number(p.seatsTaken ?? 0),
          p.startsAt ? String(p.startsAt) : "",
        ]),
      };
    },
  },
  groups: {
    permission: "admin.plan.read",
    title: "گزارش گروه‌ها",
    description: "فهرست گروه‌های پلتفرم",
    bridgePath: "/api/internal/admin/groups",
    build: (data) => {
      const rows = (data as { rows: Array<Record<string, unknown>> }).rows ?? [];
      return {
        headers: ["شناسه", "نام", "شناسهٔ یکتا", "نمایش", "نحوهٔ عضویت", "تاریخ ساخت"],
        widths: [26, 24, 18, 12, 14, 16],
        rows: rows.map((g) => [
          String(g.id ?? ""),
          String(g.name ?? ""),
          String(g.handle ?? ""),
          String(g.visibility ?? ""),
          String(g.joinPolicy ?? ""),
          g.createdAt ? new Date(Number(g.createdAt)).toISOString() : "",
        ]),
      };
    },
  },
  invitations: {
    permission: "admin.plan.read",
    title: "گزارش دعوت‌نامه‌ها",
    description: "دفتر دعوت‌نامه‌ها و دسترسی‌ها",
    bridgePath: "/api/internal/admin/invitations",
    build: (data) => {
      const invites = (data as { invites?: { rows?: Array<Record<string, unknown>> } }).invites;
      const rows = invites?.rows ?? [];
      return {
        headers: ["شناسه", "عنوان", "وضعیت", "قفل", "استفاده", "حداکثر استفاده", "دسترسی فعال", "تاریخ ساخت"],
        widths: [26, 30, 12, 8, 10, 14, 14, 16],
        rows: rows.map((i) => [
          String(i.id ?? ""),
          String(i.title ?? ""),
          String(i.status ?? ""),
          i.locked ? "با رمز" : "باز",
          Number(i.usesCount ?? 0),
          i.maxUses === null ? "نامحدود" : Number(i.maxUses ?? 0),
          Number(i.activeGrants ?? 0),
          i.createdAt ? new Date(Number(i.createdAt)).toISOString() : "",
        ]),
      };
    },
  },
  passports: {
    permission: "admin.user.read",
    title: "گزارش گذرنامه",
    description: "مهرهای گذرنامهٔ ثبت‌شده",
    bridgePath: "/api/internal/admin/passports",
    build: (data) => {
      const rows = (data as { rows: Array<Record<string, unknown>> }).rows ?? [];
      return {
        headers: ["کاربر", "پلن", "دنیا", "تاریخ دریافت"],
        widths: [26, 26, 14, 16],
        rows: rows.map((s) => [
          String(s.userId ?? ""),
          String(s.planId ?? ""),
          String(s.world ?? ""),
          String(s.earnedAt ?? ""),
        ]),
      };
    },
  },
  reputation: {
    permission: "admin.user.read",
    title: "گزارش اعتبار و امتیازها",
    description: "سه هویت مستقل امتیاز؛ هرگز با هم جمع نمی‌شوند",
    bridgePath: "/api/internal/admin/reputation",
    build: (data) => {
      const rows = (data as { rows: Array<Record<string, unknown>> }).rows ?? [];
      return {
        headers: ["هویت", "هدف", "امتیاز", "وضعیت", "تاریخ"],
        widths: [14, 26, 10, 12, 16],
        rows: rows.map((r) => [
          String(r.identity ?? ""),
          String(r.targetId ?? ""),
          Number(r.overall ?? 0),
          String(r.status ?? ""),
          String(r.createdAt ?? ""),
        ]),
      };
    },
  },
  analytics: {
    permission: "admin.report.read",
    title: "گزارش روند روزانه",
    description: "سری روزانهٔ کاربران، پلن‌ها، حضورها، مهرها و امتیازها",
    bridgePath: "/api/internal/admin/bi?days=90",
    build: (data) => {
      const series =
        (data as { series?: Array<Record<string, unknown>> }).series ?? [];
      return {
        headers: ["تاریخ", "کاربران جدید", "پلن‌های جدید", "حضورهای تأییدشده", "مهرهای گذرنامه", "امتیازها"],
        widths: [16, 14, 14, 16, 16, 12],
        rows: series.map((s) => [
          String(s.date ?? ""),
          Number(s.users ?? 0),
          Number(s.plans ?? 0),
          Number(s.checkIns ?? 0),
          Number(s.stamps ?? 0),
          Number(s.ratings ?? 0),
        ]),
      };
    },
  },
};

export async function GET(
  req: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  const { resource } = await params;
  const spec = RESOURCES[resource];
  if (!spec) {
    return NextResponse.json({ code: "UNKNOWN_RESOURCE" }, { status: 404 });
  }

  // 1. Authentication + authorization؛ independent of the UI
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const permissions = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!permissions.has(spec.permission)) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  // 2. Data؛ the same bridge the page uses
  const result = await bridgeGet<unknown>(spec.bridgePath);
  if (!result.ok) {
    return NextResponse.json({ code: "BRIDGE_UNAVAILABLE", message_fa: result.message_fa }, { status: 503 });
  }

  const { headers, rows, widths } = spec.build(result.data);
  const format = new URL(req.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const generatedAt = new Date();

  if (format === "csv") {
    const csv = toCsv([headers, ...rows]);
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${exportFilename(resource, "csv", generatedAt)}"`,
        "cache-control": "no-store",
      },
    });
  }

  const xlsx = buildXlsx({
    title: spec.title,
    description: spec.description,
    period: "کل دادهٔ موجود",
    generatedAt,
    sheets: [
      {
        name: spec.title.replace(/^گزارش\s*/, "") || resource,
        widths,
        rows: [headers, ...rows] as XlsxCell[][],
      },
    ],
  });
  return new NextResponse(new Uint8Array(xlsx), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${exportFilename(resource, "xlsx", generatedAt)}"`,
      "cache-control": "no-store",
    },
  });
}
