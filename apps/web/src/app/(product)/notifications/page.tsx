import { SectionShell } from "@/components/section-shell";
import { IconBell } from "@/components/ui/icons";

export const metadata = { title: "اعلان‌ها" };

export default function NotificationsPage() {
  return (
    <SectionShell
      icon={IconBell}
      title="اعلان‌ها"
      description="اعلان‌های تو به‌زودی اینجا جمع می‌شود."
    />
  );
}
