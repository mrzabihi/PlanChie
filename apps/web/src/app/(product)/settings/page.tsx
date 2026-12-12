import { SectionShell } from "@/components/section-shell";
import { IconSettings } from "@/components/ui/icons";

export const metadata = { title: "تنظیمات" };

export default function SettingsPage() {
  return (
    <SectionShell
      icon={IconSettings}
      title="تنظیمات"
      description="تنظیمات حساب و حریم خصوصی به‌زودی اینجا فعال می‌شود."
    />
  );
}
