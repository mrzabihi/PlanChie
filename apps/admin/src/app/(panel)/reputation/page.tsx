import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { ReputationClient, type AdminRatingRow } from "./reputation-client";

export const metadata = { title: "اعتبار و امتیازها" };
export const dynamic = "force-dynamic";

interface ReputationResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminRatingRow[];
}

export default async function ReputationPage() {
  await requirePermission("admin.user.read");
  const result = await bridgeGet<ReputationResponse>("/api/internal/admin/reputation");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="اعتبار و امتیازها" description="سه هویت مستقل امتیاز" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  return (
    <>
      <PageHeader
        title="اعتبار و امتیازها"
        description="سه هویت مستقل: تجربه، برگزارکننده، گروه؛ این‌ها هرگز با هم جمع نمی‌شوند و ادمین نمی‌تواند مقدار امتیاز را مستقیم ویرایش کند"
        actions={<ExportMenu resource="reputation" />}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="امتیازی ثبت نشده"
          description="امتیازها فقط پس از حضور تأییدشدهٔ سرور و بازبینی سردبیر ثبت می‌شوند"
        />
      ) : (
        <ReputationClient rows={rows} />
      )}
    </>
  );
}
