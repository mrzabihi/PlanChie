import { bridgeGet } from "@/lib/admin/bridge";
import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { Notice } from "@/components/ui/states";
import { SurpriseWheelAdmin, type WheelAdminSnapshot } from "./surprise-wheel-admin";

export const metadata = { title: "مدیریت گردونهٔ غافلگیرم کن" };
export const dynamic = "force-dynamic";

export default async function SurpriseWheelPage() {
  await requirePermission("admin.flag.read");

  const result = await bridgeGet<WheelAdminSnapshot & { ok?: boolean }>(
    "/api/internal/admin/surprise-wheel?view=all",
  );

  if (!result.ok) {
    return (
      <>
        <PageHeader
          title="مدیریت گردونهٔ غافلگیرم کن"
          description="تنظیمات، اولویت‌ها، هدیه‌ها، شبیه‌ساز و گزارش گردونه"
        />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="مدیریت گردونهٔ غافلگیرم کن"
        description="تنظیمات واقعی گردونه، اولویت محتوا، کمپین هدیه، شبیه‌ساز و گزارش، همه از وضعیت واقعی سرور"
      />
      <SurpriseWheelAdmin initial={result.data} />
    </>
  );
}
