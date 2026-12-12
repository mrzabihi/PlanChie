import { SectionShell } from "@/components/section-shell";
import { IconMail } from "@/components/ui/icons";

export const metadata = { title: "دعوت‌نامه‌ها" };

export default function InvitesPage() {
  return (
    <SectionShell
      icon={IconMail}
      title="دعوت‌نامه‌ها"
      description="فهرست دعوت‌نامه‌های تو به‌زودی اینجا نمایش داده می‌شود."
    />
  );
}
