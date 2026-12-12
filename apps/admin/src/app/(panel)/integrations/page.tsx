import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/states";

export const metadata = { title: "اتصالات و کلیدها" };
export const dynamic = "force-dynamic";

interface IntegrationRow {
  name: string;
  purpose: string;
  status: "connected" | "not_configured" | "blocked";
  note: string;
}

/**
 * Honest integration status. A service is only "connected" when its credential
 * is actually present in the server env — never a pretend connection. Secrets
 * are never displayed, only their presence.
 */
function loadIntegrations(): IntegrationRow[] {
  const has = (key: string) => Boolean(process.env[key] && process.env[key]!.length > 0);
  return [
    {
      name: "نشان (نقشه)",
      purpose: "جست‌وجوی مکان و نقشه",
      status: has("NESHAN_API_KEY") ? "connected" : "not_configured",
      note: has("NESHAN_API_KEY") ? "کلید در سرور تنظیم شده است." : "کلید API نشان تنظیم نشده است.",
    },
    {
      name: "مدل‌های هوش مصنوعی",
      purpose: "پیشنهاد و دستیار",
      status: has("AI_API_KEY") ? "connected" : "not_configured",
      note: has("AI_API_KEY")
        ? "کلید در سرور تنظیم شده است."
        : "کلید مدل هوش مصنوعی تنظیم نشده است. محصول بدون آن هم کار می‌کند (fallback قطعی).",
    },
    {
      name: "پیامک (OTP)",
      purpose: "ارسال کد ورود",
      status: has("SMS_API_KEY") ? "connected" : "not_configured",
      note: has("SMS_API_KEY") ? "کلید در سرور تنظیم شده است." : "در حالت توسعه، کد OTP ثابت است.",
    },
  ];
}

const STATUS: Record<IntegrationRow["status"], { tone: "ok" | "warn" | "danger"; label: string }> = {
  connected: { tone: "ok", label: "متصل" },
  not_configured: { tone: "warn", label: "تنظیم‌نشده" },
  blocked: { tone: "danger", label: "مسدود" },
};

export default async function IntegrationsPage() {
  await requirePermission("admin.flag.read");
  const rows = loadIntegrations();

  return (
    <>
      <PageHeader
        title="اتصالات و کلیدها"
        description="وضعیت سرویس‌های خارجی. کلیدها هرگز در رابط کاربری یا باندل نمایش داده نمی‌شوند — فقط وجود یا نبودشان."
      />

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>سرویس</th>
              <th>کاربرد</th>
              <th>وضعیت</th>
              <th>توضیح</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = STATUS[r.status];
              return (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{r.purpose}</td>
                  <td>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </td>
                  <td className="muted">{r.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Notice tone="warn" >
        افزودن/ویرایش کلید از طریق رابط کاربری نیازمند یک جدول پیکربندی رمزنگاری‌شده در
        پایگاه‌داده است که هنوز ساخته نشده. تا آن زمان کلیدها فقط از متغیرهای محیطی سرور خوانده
        می‌شوند و این صفحه وضعیت واقعی آن‌ها را نشان می‌دهد — بدون ادعای اتصال کاذب.
      </Notice>
    </>
  );
}
