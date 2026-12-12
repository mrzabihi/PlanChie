import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, planStatusBadge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "تقویم پلن‌ها" };
export const dynamic = "force-dynamic";

interface AdminPlanRow {
  id: string;
  title: string;
  status: string;
  startsAt: string | null;
  world: string | null;
}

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
        <PageHeader title="تقویم پلن‌ها" description="پلن‌های زمان‌بندی‌شده." />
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
        description={`${scheduled.length.toLocaleString("fa-IR")} پلن زمان‌بندی‌شده. پلن‌های بدون زمان در تقویم نمایش داده نمی‌شوند.`}
      />

      {byDay.size === 0 ? (
        <EmptyState
          title="پلن زمان‌بندی‌شده‌ای نیست"
          description="با تعیین زمان شروع برای پلن‌ها، این تقویم پر می‌شود."
        />
      ) : (
        <div className="stack">
          {[...byDay.entries()].map(([day, plans]) => (
            <section className="panel" key={day}>
              <div className="panel__head">
                <div>
                  <h2>
                    {new Date(day).toLocaleDateString("fa-IR", {
                      calendar: "persian",
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </h2>
                  <p>{plans.length.toLocaleString("fa-IR")} پلن</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>عنوان</th>
                      <th>وضعیت</th>
                      <th>دنیا</th>
                      <th>ساعت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((p) => {
                      const badge = planStatusBadge(p.status);
                      return (
                        <tr key={p.id}>
                          <td>{p.title}</td>
                          <td>
                            <Badge tone={badge.tone}>{badge.label}</Badge>
                          </td>
                          <td>{p.world ?? <span className="muted">—</span>}</td>
                          <td className="num">
                            {p.startsAt
                              ? new Date(p.startsAt).toLocaleTimeString("fa-IR", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
