import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "اعتبار و امتیازها" };
export const dynamic = "force-dynamic";

interface AdminRatingRow {
  identity: "experience" | "organizer" | "group";
  targetId: string;
  overall: number;
  status: string;
  createdAt: string;
}

interface ReputationResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminRatingRow[];
}

const IDENTITY_LABELS: Record<string, string> = {
  experience: "تجربه",
  organizer: "برگزارکننده",
  group: "گروه",
};

const STATUS_LABELS: Record<string, { tone: "ok" | "warn" | "danger" | "neutral"; label: string }> = {
  approved: { tone: "ok", label: "تأییدشده" },
  pending: { tone: "warn", label: "در انتظار" },
  rejected: { tone: "danger", label: "ردشده" },
  flagged: { tone: "danger", label: "علامت‌خورده" },
};

export default async function ReputationPage() {
  await requirePermission("admin.user.read");
  const result = await bridgeGet<ReputationResponse>("/api/internal/admin/reputation");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="اعتبار و امتیازها" description="سه هویت مستقل امتیاز." />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  // Group by identity — never combine into one score.
  const byIdentity = new Map<string, AdminRatingRow[]>();
  for (const r of rows) {
    const list = byIdentity.get(r.identity) ?? [];
    list.push(r);
    byIdentity.set(r.identity, list);
  }

  return (
    <>
      <PageHeader
        title="اعتبار و امتیازها"
        description="سه هویت مستقل: تجربه، برگزارکننده، گروه. این‌ها هرگز با هم جمع نمی‌شوند و ادمین نمی‌تواند مقدار امتیاز را مستقیم ویرایش کند."
        actions={<ExportMenu resource="reputation" />}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="امتیازی ثبت نشده"
          description="امتیازها فقط پس از حضور تأییدشدهٔ سرور و بازبینی سردبیر ثبت می‌شوند."
        />
      ) : (
        <div className="stack">
          {(["experience", "organizer", "group"] as const).map((identity) => {
            const list = byIdentity.get(identity) ?? [];
            if (list.length === 0) return null;
            const avg = list.reduce((s, r) => s + r.overall, 0) / list.length;
            return (
              <section className="panel" key={identity}>
                <div className="panel__head">
                  <div>
                    <h2>{IDENTITY_LABELS[identity]}</h2>
                    <p>
                      {list.length.toLocaleString("fa-IR")} امتیاز — میانگین{" "}
                      {avg.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} از ۵
                    </p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>هدف</th>
                        <th>امتیاز</th>
                        <th>وضعیت</th>
                        <th>تاریخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((r, i) => {
                        const st = STATUS_LABELS[r.status] ?? { tone: "neutral" as const, label: r.status };
                        return (
                          <tr key={`${r.targetId}-${i}`}>
                            <td className="mono">{r.targetId.slice(0, 14)}…</td>
                            <td className="num">{r.overall.toLocaleString("fa-IR")} / ۵</td>
                            <td>
                              <Badge tone={st.tone}>{st.label}</Badge>
                            </td>
                            <td className="num">
                              {new Date(r.createdAt).toLocaleDateString("fa-IR", {
                                calendar: "persian",
                                month: "short",
                                day: "numeric",
                              })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
