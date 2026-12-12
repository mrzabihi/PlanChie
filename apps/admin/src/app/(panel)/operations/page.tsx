import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "مرکز عملیات" };
export const dynamic = "force-dynamic";

interface OperationsResponse {
  asOf: string;
  available: boolean;
  reason_fa?: string;
  signals: Array<{ id: string; severity: string; title_fa: string; detail_fa: string; count: number }>;
}

export default async function OperationsPage() {
  await requirePermission("admin.report.read");
  const result = await bridgeGet<OperationsResponse>("/api/internal/admin/operations");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="مرکز عملیات" description="سیگنال‌های زندهٔ عملیات." />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { available, reason_fa, signals } = result.data;

  return (
    <>
      <PageHeader
        title="مرکز عملیات"
        description="سیگنال‌های زندهٔ عملیات: رخدادهای در جریان، سفارش‌های در معرض ریسک، درخواست‌های باز."
      />

      {!available ? (
        <Notice tone="warn">{reason_fa ?? "دادهٔ عملیات در دسترس نیست."}</Notice>
      ) : signals.length === 0 ? (
        <EmptyState
          title="سیگنال فعالی نیست"
          description="همه‌چیز آرام است؛ هیچ رخداد در جریان یا سفارش در معرض ریسکی وجود ندارد."
        />
      ) : (
        <div className="stack">
          {signals.map((s) => (
            <div className="panel" key={s.id}>
              <div className="panel__head">
                <div>
                  <h2>{s.title_fa}</h2>
                  <p>{s.detail_fa}</p>
                </div>
                <span className="kpi-card__value" style={{ fontSize: "1.4rem" }}>
                  {s.count.toLocaleString("fa-IR")}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
