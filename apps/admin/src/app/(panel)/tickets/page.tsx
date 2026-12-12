import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "تیکت‌های پشتیبانی" };
export const dynamic = "force-dynamic";

export default async function TicketsPage() {
  await requirePermission("admin.ticket.read");

  return (
    <>
      <PageHeader
        title="تیکت‌های پشتیبانی"
        description="تیکت‌های کاربران با وضعیت، مسئول و تاریخ ورود."
      />

      <Notice tone="warn">
        هنوز جدول تیکت در پایگاه‌داده ساخته نشده است. این صفحه با اتصال به جدول واقعی تیکت‌ها
        فعال می‌شود و سپس امکان مشاهدهٔ وضعیت، ارجاع به یک مسئول، و تاریخ ورود/آخرین به‌روزرسانی
        را فراهم می‌کند. تا آن زمان هیچ تیکت ساختگی نمایش داده نمی‌شود.
      </Notice>

      <EmptyState
        title="تیکتی ثبت نشده"
        description="پس از فعال‌شدن سیستم تیکت، تیکت‌های کاربران اینجا فهرست می‌شوند."
      />
    </>
  );
}
