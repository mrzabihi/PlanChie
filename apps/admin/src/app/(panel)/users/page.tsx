import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { Badge, roleBadge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "کاربران" };
export const dynamic = "force-dynamic";

interface AdminUserRow {
  id: string;
  role: "user" | "curator" | "admin";
  status: "active" | "deleted";
  displayName: string | null;
  hasPhone: boolean;
  hasEmail: boolean;
  reviewWorlds: string[] | null;
  createdAt: number;
}

interface UsersResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminUserRow[];
}

export default async function UsersPage() {
  await requirePermission("admin.user.read");
  const result = await bridgeGet<UsersResponse>("/api/internal/admin/users");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="کاربران" description="فهرست حساب‌های پلتفرم." />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  return (
    <>
      <PageHeader
        title="کاربران"
        description={`${rows.length.toLocaleString("fa-IR")} حساب ثبت‌شده. اطلاعات حساس (هش تلفن، ایمیل کامل) نمایش داده نمی‌شود.`}
        actions={<ExportMenu resource="users" />}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="کاربری ثبت نشده"
          description="با ورود اولین کاربر به پلتفرم، این فهرست پر می‌شود."
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام نمایشی</th>
                <th>نقش</th>
                <th>وضعیت</th>
                <th>شناسه‌ها</th>
                <th>دامنهٔ بازبینی</th>
                <th>تاریخ عضویت</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const role = roleBadge(u.role);
                return (
                  <tr key={u.id}>
                    <td>{u.displayName ?? <span className="muted">—</span>}</td>
                    <td>
                      <Badge tone={role.tone}>{role.label}</Badge>
                    </td>
                    <td>
                      <Badge tone={u.status === "active" ? "ok" : "danger"}>
                        {u.status === "active" ? "فعال" : "حذف‌شده"}
                      </Badge>
                    </td>
                    <td>
                      <span className="muted">
                        {[u.hasPhone && "تلفن", u.hasEmail && "ایمیل"].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </td>
                    <td>
                      {u.reviewWorlds && u.reviewWorlds.length > 0 ? (
                        <span className="muted">{u.reviewWorlds.join("، ")}</span>
                      ) : (
                        <span className="muted">همه</span>
                      )}
                    </td>
                    <td className="num">
                      {new Date(u.createdAt).toLocaleDateString("fa-IR", {
                        calendar: "persian",
                        year: "numeric",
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
      )}
    </>
  );
}
