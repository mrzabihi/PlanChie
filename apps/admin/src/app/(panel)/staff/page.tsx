import { requirePermission } from "@/lib/admin/guard";
import { devListAdminAccounts, isAdminDevMode } from "@planchie/core/admin";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";

export const metadata = { title: "کارکنان و نقش‌ها" };
export const dynamic = "force-dynamic";

interface StaffRow {
  id: string;
  username: string;
  roles: string[];
  status: "active" | "suspended";
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  createdAt: number;
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "مدیر ارشد",
  finance_officer: "افسر مالی",
  content_editor: "سردبیر محتوا",
  support_agent: "پشتیبان",
  viewer: "بازدیدکننده",
};

/**
 * Admin accounts live in the admin process's own store, so this server
 * component reads them directly (no bridge, no self-fetch that would drop the
 * session cookie). Never returns password hashes or TOTP secrets.
 */
function loadStaff(): StaffRow[] {
  if (!isAdminDevMode()) return [];
  return devListAdminAccounts().map((a) => ({
    id: a.id,
    username: a.username,
    roles: a.roles,
    status: a.status,
    mfaEnabled: a.mfaEnabled,
    mustChangePassword: a.mustChangePassword,
    createdAt: a.createdAt,
  }));
}

export default async function StaffPage() {
  await requirePermission("admin.account.read");
  const rows = loadStaff();

  return (
    <>
      <PageHeader
        title="کارکنان و نقش‌ها"
        description="حساب‌های ادمین پنل. هر حساب یک یا چند نقش دارد؛ دسترسی‌ها از نقش‌ها مشتق می‌شوند."
      />

      {rows.length === 0 ? (
        <EmptyState
          title="حساب ادمینی ثبت نشده"
          description="حساب bootstrap در اولین ورود ساخته می‌شود."
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام کاربری</th>
                <th>نقش‌ها</th>
                <th>وضعیت</th>
                <th>ورود دومرحله‌ای</th>
                <th>تاریخ ساخت</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="mono">{a.username}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {a.roles.map((r) => (
                        <Badge key={r} tone="info">
                          {ROLE_LABELS[r] ?? r}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    <Badge tone={a.status === "active" ? "ok" : "danger"}>
                      {a.status === "active" ? "فعال" : "معلق"}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={a.mfaEnabled ? "ok" : "warn"}>
                      {a.mfaEnabled ? "فعال" : "غیرفعال"}
                    </Badge>
                  </td>
                  <td className="num">
                    {new Date(a.createdAt).toLocaleDateString("fa-IR", {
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

      <div className="notice" style={{ marginTop: 20 }}>
        افزودن ادمین جدید با نقش مشخص، و تعلیق/فعال‌سازی حساب، در گام بعدی این ماژول با
        maker-checker پیاده می‌شود. تا آن زمان این صفحه فقط خواندنی است — هیچ دکمهٔ بی‌عملکردی
        نمایش داده نمی‌شود.
      </div>
    </>
  );
}
