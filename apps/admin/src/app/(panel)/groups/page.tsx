import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "گروه‌ها" };
export const dynamic = "force-dynamic";

interface AdminGroupRow {
  id: string;
  name: string;
  handle: string;
  ownerId: string;
  visibility: string;
  joinPolicy: string;
  createdAt: number;
}

interface GroupsResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminGroupRow[];
}

const VISIBILITY_LABELS: Record<string, string> = {
  public: "عمومی",
  private: "خصوصی",
  unlisted: "غیرفهرست‌شده",
};

const JOIN_LABELS: Record<string, string> = {
  open: "باز",
  approval: "با تأیید",
  invite_only: "فقط دعوت",
};

export default async function GroupsPage() {
  await requirePermission("admin.plan.read");
  const result = await bridgeGet<GroupsResponse>("/api/internal/admin/groups");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="گروه‌ها" description="فهرست گروه‌های پلتفرم." />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  return (
    <>
      <PageHeader title="گروه‌ها" description={`${rows.length.toLocaleString("fa-IR")} گروه ثبت‌شده.`}
        actions={<ExportMenu resource="groups" />}
      />

      {rows.length === 0 ? (
        <EmptyState title="گروهی ثبت نشده" description="با ساخت اولین گروه، این فهرست پر می‌شود." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام</th>
                <th>شناسه</th>
                <th>نمایش</th>
                <th>نحوهٔ عضویت</th>
                <th>تاریخ ساخت</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.id}>
                  <td>{g.name}</td>
                  <td className="mono">@{g.handle}</td>
                  <td>
                    <Badge tone={g.visibility === "public" ? "info" : "neutral"}>
                      {VISIBILITY_LABELS[g.visibility] ?? g.visibility}
                    </Badge>
                  </td>
                  <td>{JOIN_LABELS[g.joinPolicy] ?? g.joinPolicy}</td>
                  <td className="num">
                    {new Date(g.createdAt).toLocaleDateString("fa-IR", {
                      calendar: "persian",
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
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
