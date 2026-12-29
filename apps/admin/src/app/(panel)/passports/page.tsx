import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { KpiCard } from "@/components/ui/kpi-card";
import { EmptyState, Notice } from "@/components/ui/states";
import { PassportsClient, type PassportAdminRow } from "./passports-client";

export const metadata = { title: "گذرنامه" };
export const dynamic = "force-dynamic";

interface PassportAdminSnapshot {
  asOf: string;
  totalStamps: number;
  distinctUsers: number;
  rows: PassportAdminRow[];
}

export default async function PassportsPage() {
  await requirePermission("admin.user.read");
  const result = await bridgeGet<PassportAdminSnapshot>("/api/internal/admin/passports");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="گذرنامه" description="دفتر مهرهای گذرنامه" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { totalStamps, distinctUsers, rows } = result.data;

  return (
    <>
      <PageHeader
        title="گذرنامه"
        description="مهرها فقط پس از حضور تأییدشدهٔ سرور ثبت می‌شوند؛ ادمین نمی‌تواند مهر بسازد یا حذف کند"
        actions={<ExportMenu resource="passports" />}
      />

      <div className="kpi-grid">
        <KpiCard label="کل مهرها" value={totalStamps} />
        <KpiCard label="کاربران دارای مهر" value={distinctUsers} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="مهری ثبت نشده"
          description="با شرکت کاربران در پلن‌ها و تأیید حضور، مهرها اینجا ثبت می‌شوند"
        />
      ) : (
        <PassportsClient rows={rows} />
      )}
    </>
  );
}
