import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice } from "@/components/ui/states";
import { CalendarClient, type AdminPlanRow } from "./calendar-client";

export const metadata = { title: "تقویم پلن‌ها" };
export const dynamic = "force-dynamic";

interface PlansResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminPlanRow[];
}

/** Group scheduled plans by Persian calendar day (YYYY-MM-DD key). */
function groupByDay(plans: AdminPlanRow[]): Map<string, AdminPlanRow[]> {
  const map = new Map<string, AdminPlanRow[]>();
  for (const p of plans) {
    if (!p.startsAt) continue;
    const d = new Date(p.startsAt);
    const key = d.toISOString().slice(0, 10);
    const list = map.get(key) ?? [];
    list.push(p);
    map.set(key, list);
  }
  return new Map([...map.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

export default async function CalendarPage() {
  await requirePermission("admin.plan.read");
  const result = await bridgeGet<PlansResponse>("/api/internal/admin/plans");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="تقویم پلن‌ها" description="پلن‌های زمان‌بندی‌شده" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const scheduled = result.data.rows.filter((p) => p.startsAt !== null);
  const byDay = groupByDay(scheduled);

  return (
    <>
      <PageHeader
        title="تقویم پلن‌ها"
        description={`${scheduled.length.toLocaleString("fa-IR")} پلن زمان‌بندی‌شده؛ پلن‌های بدون زمان در تقویم نمایش داده نمی‌شوند`}
      />

      {byDay.size === 0 ? (
        <EmptyState
          title="پلن زمان‌بندی‌شده‌ای نیست"
          description="با تعیین زمان شروع برای پلن‌ها، این تقویم پر می‌شود"
        />
      ) : (
        <CalendarClient byDay={[...byDay.entries()]} />
      )}
    </>
  );
}
