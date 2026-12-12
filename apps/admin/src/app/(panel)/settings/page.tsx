import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { Notice } from "@/components/ui/states";

export const metadata = { title: "تنظیمات" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requirePermission("admin.flag.read");

  return (
    <>
      <PageHeader
        title="تنظیمات"
        description="تنظیمات مرکزی پلتفرم و قابلیت‌ها."
      />

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>قابلیت‌ها (Feature Flags)</h2>
            <p>هر قابلیت در سمت سرور ارزیابی می‌شود، نه فقط در رابط کاربری.</p>
          </div>
        </div>
        <Notice tone="warn">
          جدول قابلیت‌ها هنوز در پایگاه‌داده ساخته نشده است. با افزودن جدول `feature_flag`، این
          بخش به‌صورت واقعی قابل مدیریت می‌شود. تا آن زمان هیچ کلید ساختگی نمایش داده نمی‌شود.
        </Notice>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>تنظیمات عمومی</h2>
            <p>پیکربندی محیط اجرا.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <tbody>
              <tr>
                <td>محیط اجرا</td>
                <td className="num">
                  <span className="badge badge--warn">توسعه</span>
                </td>
              </tr>
              <tr>
                <td>حالت پایگاه‌داده</td>
                <td className="num">
                  <span className="badge badge--neutral">بدون پایگاه‌داده (حافظه)</span>
                </td>
              </tr>
              <tr>
                <td>پل دادهٔ پلتفرم</td>
                <td className="num">
                  <span className="badge badge--ok">متصل</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
