import { SectionShell } from "@/components/section-shell";
import { IconCoins } from "@/components/ui/icons";

export const metadata = { title: "دنگ و حساب‌ها" };

export default function DebtsPage() {
  return (
    <SectionShell
      icon={IconCoins}
      title="دنگ و حساب‌ها"
      description="دنگ و حساب‌های گروهی به‌زودی اینجا مدیریت می‌شود."
    />
  );
}
