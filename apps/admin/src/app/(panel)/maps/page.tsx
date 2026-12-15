import { bridgeGet } from "@/lib/admin/bridge";
import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { Notice } from "@/components/ui/states";
import { MapsAdmin, type GeoAdminSnapshot } from "./maps-admin";

export const metadata = { title: "نقشه و مکان" };
export const dynamic = "force-dynamic";

export default async function MapsPage() {
  await requirePermission("admin.flag.read");

  const result = await bridgeGet<GeoAdminSnapshot & { ok: boolean }>(
    "/api/internal/admin/geo/status",
  );

  if (!result.ok) {
    return (
      <>
        <PageHeader
          title="نقشه و مکان"
          description="پیکربندی، سرویس‌ها و مصرف هوش مکانی"
        />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="نقشه و مکان"
        description="پیکربندی، سرویس‌ها و مصرف هوش مکانی، همه از وضعیت واقعی سرور"
      />
      <MapsAdmin initial={result.data} />
    </>
  );
}
