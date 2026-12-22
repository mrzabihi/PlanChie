import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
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

interface GeoStatus {
  ok: boolean;
  configured: boolean;
  serviceKeyMasked: string | null;
  mapKeyPresent: boolean;
  providers: Array<{ id: string; displayName: string; configured: boolean; enabled: boolean }>;
}

/**
 * Honest integration status. A service is only "connected" when its credential
 * is actually present in the process that uses it — never a pretend connection.
 * The admin process (3001) cannot see the web process's env, so platform
 * credentials are read through the service-token bridge (single source of
 * truth), exactly like every other platform read. Secrets are never displayed,
 * only their presence.
 */
export default async function IntegrationsPage() {
  await requirePermission("admin.flag.read");

  const geo = await bridgeGet<GeoStatus>("/api/internal/admin/geo/status");

  const rows: IntegrationRow[] = [];

  if (geo.ok) {
    const masked = geo.data.serviceKeyMasked;
    const connectedNote = masked
      ? "کلید سرویس در سرور پلتفرم تنظیم شده است (" + masked + ")"
      : "کلید سرویس در سرور پلتفرم تنظیم شده است";
    rows.push({
      name: "نشان (نقشه و مکان)",
      purpose: "جست‌وجوی مکان، نقشه‌برداری و مسیریابی",
      status: geo.data.configured ? "connected" : "not_configured",
      note: geo.data.configured
        ? connectedNote
        : "کلید سرویس نشان در سرور پلتفرم تنظیم نشده است",
    });
  } else {
    rows.push({
      name: "نشان (نقشه و مکان)",
      purpose: "جست‌وجوی مکان، نقشه‌برداری و مسیریابی",
      status: "blocked",
      note: geo.message_fa,
    });
  }

  // These adapters exist in the platform but no real provider is wired yet:
  // production fails closed (NullSmsAdapter / NullEmailAdapter / no AI key).
  rows.push({
    name: "پیامک (OTP)",
    purpose: "ارسال کد ورود",
    status: "not_configured",
    note: "هیچ ارائه‌دهندهٔ پیامکی متصل نشده است؛ در تولید ارسال به‌صورت بسته (fail-closed) رد می‌شود",
  });
  rows.push({
    name: "ایمیل",
    purpose: "اعلان‌ها و کد تأیید ایمیل",
    status: "not_configured",
    note: "هیچ ارائه‌دهندهٔ ایمیلی متصل نشده است؛ در تولید ارسال به‌صورت بسته (fail-closed) رد می‌شود",
  });
  rows.push({
    name: "مدل‌های هوش مصنوعی",
    purpose: "پیشنهاد و دستیار",
    status: "not_configured",
    note: "هیچ کلید مدلی تنظیم نشده است؛ محصول بدون آن هم کار می‌کند (fallback قطعی)",
  });

  const STATUS: Record<IntegrationRow["status"], { tone: "ok" | "warn" | "danger"; label: string }> = {
    connected: { tone: "ok", label: "متصل" },
    not_configured: { tone: "warn", label: "تنظیم‌نشده" },
    blocked: { tone: "danger", label: "مسدود" },
  };

  return (
    <>
      <PageHeader
        title="اتصالات و کلیدها"
        description="وضعیت سرویس‌های خارجی؛ کلیدها هرگز در رابط کاربری یا باندل نمایش داده نمی‌شوند، فقط وجود یا نبودشان"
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

      <Notice tone="warn">
        افزودن/ویرایش کلید از طریق رابط کاربری نیازمند یک جدول پیکربندی رمزنگاری‌شده در
        پایگاه‌داده است که هنوز ساخته نشده؛ تا آن زمان کلیدها فقط از متغیرهای محیطی سرور خوانده
        می‌شوند و این صفحه وضعیت واقعی آن‌ها را از سرور پلتفرم نشان می‌دهد، بدون ادعای اتصال کاذب
      </Notice>
    </>
  );
}
