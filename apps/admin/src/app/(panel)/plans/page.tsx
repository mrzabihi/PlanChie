import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { Badge, planStatusBadge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";
import { ReviewActions } from "./review-actions";

export const metadata = { title: "پلن‌ها" };
export const dynamic = "force-dynamic";

interface AdminPlanRow {
  id: string;
  title: string;
  hostId: string;
  world: string | null;
  status: string;
  visibility: "public" | "private" | "confidential";
  priceModel: "free" | "paid";
  amount: number | null;
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  createdAt: number;
  publishedAt: string | null;
}

interface PlansResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminPlanRow[];
}

function formatToman(rial: number | null): string {
  if (rial === null) return "—";
  return `${Math.round(rial / 10).toLocaleString("fa-IR")} تومان`;
}

export default async function PlansPage() {
  const { permissions } = await requirePermission("admin.plan.read");
  const canReview = permissions.has("admin.plan.moderate");
  const result = await bridgeGet<PlansResponse>("/api/internal/admin/plans");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="پلن‌ها" description="فهرست پلن‌های پلتفرم" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;
  const pending = rows.filter((p) => p.status === "pending_review").length;

  return (
    <>
      <PageHeader
        title="پلن‌ها"
        description={`${rows.length.toLocaleString("fa-IR")} پلن${pending > 0 ? ` — ${pending.toLocaleString("fa-IR")} در انتظار بازبینی` : ""}.`}
        actions={<ExportMenu resource="plans" />}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="پلنی ثبت نشده"
          description="با ساخت اولین پلن در پلتفرم، این فهرست پر می‌شود"
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>عنوان</th>
                <th>وضعیت</th>
                <th>دنیا</th>
                <th>نمایش</th>
                <th>قیمت</th>
                <th>ظرفیت</th>
                <th>شروع</th>
                {canReview ? <th aria-label="بازبینی" /> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const badge = planStatusBadge(p.status);
                return (
                  <tr key={p.id}>
                    <td>{p.title}</td>
                    <td>
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </td>
                    <td>{p.world ?? <span className="muted">—</span>}</td>
                    <td>
                      <Badge tone={p.visibility === "public" ? "info" : "neutral"}>
                        {p.visibility === "public"
                          ? "عمومی"
                          : p.visibility === "confidential"
                            ? "محرمانه"
                            : "خصوصی"}
                      </Badge>
                    </td>
                    <td className="num">
                      {p.priceModel === "free" ? (
                        <Badge tone="ok">رایگان</Badge>
                      ) : (
                        formatToman(p.amount)
                      )}
                    </td>
                    <td className="num">
                      {p.capacity === null ? (
                        <span className="muted">نامحدود</span>
                      ) : (
                        `${p.seatsTaken.toLocaleString("fa-IR")} / ${p.capacity.toLocaleString("fa-IR")}`
                      )}
                    </td>
                    <td className="num">
                      {p.startsAt ? (
                        new Date(p.startsAt).toLocaleDateString("fa-IR", {
                          calendar: "persian",
                          month: "short",
                          day: "numeric",
                        })
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    {canReview ? (
                      <td>
                        {p.status === "pending_review" ? (
                          <ReviewActions planId={p.id} onDone={() => {}} />
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
