import { isAdminDevMode } from "@planchie/core/admin";
import { requirePermission } from "@/lib/admin/guard";
import { isBridgeConfigured } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/states";

export const metadata = { title: "تنظیمات" };
export const dynamic = "force-dynamic";

/**
 * Real runtime state — never a hardcoded badge. Each row reflects the actual
 * process env / mode this admin server is running in.
 */
export default async function SettingsPage() {
  await requirePermission("admin.flag.read");

  const isProduction = process.env.NODE_ENV === "production";
  const devMode = isAdminDevMode();
  const bridge = isBridgeConfigured();

  return (
    <>
      <PageHeader
        title="تنظیمات"
        description="تنظیمات مرکزی پلتفرم و قابلیت‌ها"
      />

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>قابلیت‌ها (Feature Flags)</h2>
            <p>هر قابلیت در سمت سرور ارزیابی می‌شود، نه فقط در رابط کاربری</p>
          </div>
        </div>
        <Notice tone="warn">
          جدول قابلیت‌ها هنوز در پایگاه‌داده ساخته نشده است؛ با افزودن جدول `feature_flag`، این
          بخش به‌صورت واقعی قابل مدیریت می‌شود؛ تا آن زمان هیچ کلید ساختگی نمایش داده نمی‌شود
        </Notice>
      </section>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>تنظیمات عمومی</h2>
            <p>پیکربندی محیط اجرا</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <tbody>
              <tr>
                <td>محیط اجرا</td>
                <td className="num">
                  <Badge tone={isProduction ? "ok" : "warn"}>
                    {isProduction ? "تولید" : "توسعه"}
                  </Badge>
                </td>
              </tr>
              <tr>
                <td>حالت پایگاه‌داده</td>
                <td className="num">
                  <Badge tone={devMode ? "warn" : "ok"}>
                    {devMode ? "حافظهٔ توسعه (بدون پایگاه‌داده)" : "پایگاه‌دادهٔ واقعی"}
                  </Badge>
                </td>
              </tr>
              <tr>
                <td>پل دادهٔ پلتفرم</td>
                <td className="num">
                  <Badge tone={bridge ? "ok" : "warn"}>
                    {bridge ? "پیکربندی‌شده" : "پیکربندی‌نشده"}
                  </Badge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
