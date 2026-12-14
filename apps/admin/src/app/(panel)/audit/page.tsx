import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "گزارش رویدادها" };
export const dynamic = "force-dynamic";

interface AuditRow {
  id: string;
  adminId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  approvalId: string | null;
  ipHash: string | null;
  createdAt: string;
}

interface AuditResponse {
  asOf: string;
  rows: AuditRow[];
}

function actionTone(action: string): "ok" | "danger" | "warn" | "info" | "neutral" {
  if (action.includes("reject") || action.includes("suspend")) return "danger";
  if (action.includes("approve") || action.includes("reactivate")) return "ok";
  if (action.includes("review")) return "info";
  return "neutral";
}

export default async function AuditPage() {
  await requirePermission("admin.account.read");
  const result = await bridgeGet<AuditResponse>("/api/internal/admin/audit?limit=200");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="گزارش رویدادها" description="ردپای تغییرات ادمین‌ها" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  return (
    <>
      <PageHeader
        title="گزارش رویدادها"
        description="ردپای فقط‌افزودنی همهٔ اقدام‌های ادمین‌ها؛ هر ردیف تغییرناپذیر است"
      />

      {rows.length === 0 ? (
        <EmptyState
          title="رویدادی ثبت نشده"
          description="با انجام اولین اقدام مدیریتی (بازبینی پلن، تعلیق کاربر، تصمیم تأیید)، این فهرست پر می‌شود"
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>زمان</th>
                <th>اقدام</th>
                <th>موجودیت</th>
                <th>تغییر</th>
                <th>دلیل</th>
                <th>ادمین</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="num">
                    {new Date(r.createdAt).toLocaleString("fa-IR", {
                      calendar: "persian",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <Badge tone={actionTone(r.action)}>{r.action}</Badge>
                  </td>
                  <td>
                    <span className="muted">{r.entityType}</span>
                    {r.entityId ? <span dir="ltr" className="num"> · {r.entityId.slice(0, 8)}</span> : null}
                  </td>
                  <td className="num">
                    {r.before || r.after ? (
                      <span className="muted">
                        {JSON.stringify(r.before ?? {})} → {JSON.stringify(r.after ?? {})}
                      </span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>{r.reason ?? <span className="muted">—</span>}</td>
                  <td dir="ltr" className="num">
                    {r.adminId ? r.adminId.slice(0, 8) : <span className="muted">سیستم</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
