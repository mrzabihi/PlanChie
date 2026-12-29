import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { PlansClient, type AdminPlanRow } from "./plans-client";

export const metadata = { title: "پلن‌ها" };
export const dynamic = "force-dynamic";

interface PlansResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminPlanRow[];
}

export default async function PlansPage() {
  const { permissions } = await requirePermission("admin.plan.read");
  const canReview = permissions.has("admin.plan.moderate");
  const result = await bridgeGet<PlansResponse>("/api/internal/admin/plans");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="پلن‌ها" description="فهرست پلن‌های پلتفرم" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;
  const pending = rows.filter((p) => p.status === "pending_review").length;

  return (
    <>
      <PageHeader
        title="پلن‌ها"
        description={`${rows.length.toLocaleString("fa-IR")} پلن${pending > 0 ? ` — ${pending.toLocaleString("fa-IR")} در انتظار بازبینی` : ""}.`}
        actions={<ExportMenu resource="plans" />}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="پلنی ثبت نشده"
          description="با ساخت اولین پلن در پلتفرم، این فهرست پر می‌شود"
        />
      ) : (
        <PlansClient rows={rows} canReview={canReview} />
      )}
    </>
  );
}
