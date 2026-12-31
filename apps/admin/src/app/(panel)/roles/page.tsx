import {
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  MAKER_CHECKER_PERMISSIONS,
  can,
  type AdminRole,
} from "@planchie/core/admin";
import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "ماتریس دسترسی" };
export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "مدیر ارشد",
  finance_officer: "افسر مالی",
  content_editor: "سردبیر محتوا",
  support_agent: "پشتیبان",
  viewer: "بازدیدکننده",
};

const PERMISSION_LABELS: Record<string, string> = {
  "admin.account.read": "مشاهدهٔ حساب‌ها",
  "admin.account.write": "ویرایش حساب‌ها",
  "admin.account.role.assign": "تخصیص نقش",
  "admin.session.read": "مشاهدهٔ نشست‌ها",
  "admin.security.read": "مشاهدهٔ امنیت",
  "admin.user.read": "مشاهدهٔ کاربران",
  "admin.user.suspend": "تعلیق کاربر",
  "admin.user.rename": "تغییر نام کاربری",
  "admin.user.rename_short": "تغییر نام نمایشی",
  "admin.user.create": "ساخت کاربر",
  "admin.group.manage": "مدیریت گروه‌ها",
  "admin.invite.manage": "مدیریت دعوت‌نامه‌ها",
  "admin.calendar.manage": "مدیریت تقویم",
  "admin.plan.read": "مشاهدهٔ پلن‌ها",
  "admin.plan.moderate": "بازبینی پلن",
  "admin.plan.cancel": "لغو پلن",
  "admin.plan.purge": "حذف قطعی پلن نمونه",
  "admin.order.read": "مشاهدهٔ سفارش‌ها",
  "admin.order.refund": "بازپرداخت سفارش",
  "admin.ticket.read": "مشاهدهٔ تیکت‌ها",
  "admin.complaint.read": "مشاهدهٔ شکایت‌ها",
  "admin.complaint.respond": "پاسخ به شکایت",
  "admin.finance.read": "مشاهدهٔ مالی",
  "admin.finance.ledger.read": "مشاهدهٔ دفتر مالی",
  "admin.finance.refund": "بازپرداخت مالی",
  "admin.finance.settle": "تسویه",
  "admin.content.read": "مشاهدهٔ محتوا",
  "admin.content.write": "نوشتن محتوا",
  "admin.content.publish": "انتشار محتوا",
  "admin.comms.read": "مشاهدهٔ ارتباطات",
  "admin.comms.send": "ارسال ارتباطات",
  "admin.flag.read": "مشاهدهٔ قابلیت‌ها",
  "admin.flag.write": "تغییر قابلیت‌ها",
  "admin.report.read": "مشاهدهٔ گزارش‌ها",
  "admin.logs.read": "مشاهدهٔ لاگ‌ها",
};

export default async function RolesPage() {
  await requirePermission("admin.account.read");

  return (
    <>
      <PageHeader
        title="ماتریس دسترسی"
        description="هر نقش به کدام مجوزها دسترسی دارد؛ این ماتریس از منبع واحد RBAC در هستهٔ سیستم خوانده می‌شود؛ همان منبعی که APIها با آن احراز هویت می‌کنند"
      />

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ position: "sticky", insetInlineStart: 0, background: "var(--cream-soft)" }}>
                مجوز
              </th>
              {ADMIN_ROLES.map((role) => (
                <th key={role} style={{ textAlign: "center" }}>
                  {ROLE_LABELS[role]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ADMIN_PERMISSIONS.map((perm) => {
              const isMc = (MAKER_CHECKER_PERMISSIONS as readonly string[]).includes(perm);
              return (
                <tr key={perm}>
                  <td>
                    <span>{PERMISSION_LABELS[perm] ?? perm}</span>
                    {isMc && (
                      <span className="badge badge--warn" style={{ marginInlineStart: 8 }}>
                        دو‌نفره
                      </span>
                    )}
                  </td>
                  {ADMIN_ROLES.map((role) => (
                    <td key={role} style={{ textAlign: "center" }}>
                      {can(role, perm) ? (
                        <span style={{ color: "var(--ok)", fontWeight: 800 }} aria-label="دارد">
                          ✓
                        </span>
                      ) : (
                        <span style={{ color: "var(--line-strong)" }} aria-label="ندارد">
                          —
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="notice" style={{ marginTop: 20 }}>
        مجوزهای «دو‌نفره» (maker-checker) نیازمند تأیید یک ادمین دوم مستقل هستند؛ یک نفر نمی‌تواند
        آن‌ها را به‌تنهایی اعمال کند.
      </div>
    </>
  );
}
