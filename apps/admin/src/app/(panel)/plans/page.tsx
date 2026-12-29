import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { applyListQuery, parseListQuery } from "@/lib/admin/list-query";
import { PlansClient } from "./plans-client";
import { PlansHeaderActions } from "./plans-header-actions";
import { PLANS_LIST_SPEC, PLANS_QUERY_SPEC, type AdminPlanRow } from "./plans-list";

export const metadata = { title: "پلن‌ها" };
export const dynamic = "force-dynamic";

interface PlansResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminPlanRow[];
}

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { permissions } = await requirePermission("admin.plan.read");
  const canReview = permissions.has("admin.plan.moderate");
  const canPurge = permissions.has("admin.plan.purge");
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
  const query = parseListQuery(await searchParams, PLANS_QUERY_SPEC);
  const list = applyListQuery(rows, query, PLANS_LIST_SPEC);

  return (
    <>
      <PageHeader
        title="پلن‌ها"
        description={`${rows.length.toLocaleString("fa-IR")} پلن${pending > 0 ? `؛ ${pending.toLocaleString("fa-IR")} در انتظار بازبینی` : ""}`}
        actions={
          <>
            <PlansHeaderActions canManage={canReview} canPurge={canPurge} />
            <ExportMenu resource="plans" />
          </>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="هنوز پلنی ثبت نشده"
          description="با ساخت اولین پلن یا واردسازی نمونه‌ها، این فهرست پر می‌شود"
          action={<PlansHeaderActions canManage={canReview} canPurge={canPurge} variant="empty" />}
        />
      ) : (
        <PlansClient query={query} result={list} canReview={canReview} />
      )}
    </>
  );
}
