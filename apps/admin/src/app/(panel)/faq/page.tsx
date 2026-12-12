import { requirePermission } from "@/lib/admin/guard";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "مدیریت پرسش‌ها" };
export const dynamic = "force-dynamic";

export default async function FaqPage() {
  await requirePermission("admin.content.read");

  return (
    <>
      <PageHeader
        title="مدیریت پرسش‌های متداول"
        description="پرسش‌ها و پاسخ‌های صفحهٔ راهنما."
      />

      <Notice tone="warn">
        هنوز جدول پرسش‌های متداول در پایگاه‌داده ساخته نشده است. با افزودن آن، این صفحه امکان
        ساخت، ویرایش، ترتیب‌دهی و انتشار پرسش‌ها را فراهم می‌کند. تا آن زمان هیچ پرسش ساختگی
        نمایش داده نمی‌شود.
      </Notice>

      <EmptyState
        title="پرسشی ثبت نشده"
        description="پس از فعال‌شدن سیستم محتوا، پرسش‌های متداول اینجا مدیریت می‌شوند."
      />
    </>
  );
}
