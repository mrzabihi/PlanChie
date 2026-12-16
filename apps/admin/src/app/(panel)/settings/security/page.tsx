import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "تنظیمات امنیتی" };
export const dynamic = "force-dynamic";

export default async function SecuritySettingsPage() {
  const { principal } = await requirePermission("admin.security.read");

  return (
    <>
      <PageHeader
        title="تنظیمات امنیتی"
        description="وضعیت امنیتی حساب ادمین و سیاست‌های نشست."
      />

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>حساب شما</h2>
            <p>وضعیت احراز هویت با نام کاربری و رمز عبور.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <tbody>
              <tr>
                <td>نام کاربری</td>
                <td className="num mono">{principal.username}</td>
              </tr>
              <tr>
                <td>نقش‌ها</td>
                <td className="num">{principal.roles.join(" · ")}</td>
              </tr>
              <tr>
                <td>تغییر رمز اجباری</td>
                <td className="num">
                  <Badge tone={principal.mustChangePassword ? "warn" : "ok"}>
                    {principal.mustChangePassword ? "بله" : "خیر"}
                  </Badge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>سیاست نشست</h2>
            <p>قواعد امنیتی نشست ادمین.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <tbody>
              <tr>
                <td>مدت اعتبار مطلق نشست</td>
                <td className="num">۱۲ ساعت</td>
              </tr>
              <tr>
                <td>کوکی نشست</td>
                <td className="num">
                  <span className="mono">HttpOnly · SameSite=Strict</span>
                </td>
              </tr>
              <tr>
                <td>پیشوند امن در تولید</td>
                <td className="num">
                  <span className="mono">__Host-</span>
                </td>
              </tr>
              <tr>
                <td>چرخش نشست پس از تغییر اعتبارنامه</td>
                <td className="num">
                  <Badge tone="ok">فعال</Badge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="notice" style={{ marginTop: 20 }}>
        تغییر رمز از طریق جریان راه‌اندازی امن انجام می‌شود. مدیریت نشست‌های فعال
        و IP allow-list در گام بعدی این ماژول اضافه می‌شود.
      </div>
    </>
  );
}
