import { SectionShell } from "@/components/section-shell";
import { IconPin } from "@/components/ui/icons";

export const metadata = { title: "روی نقشه" };

export default function MapPage() {
  return (
    <SectionShell
      icon={IconPin}
      title="روی نقشه"
      description="نقشهٔ تجربه‌های اطرافت در حال آماده‌سازی است و به‌زودی اینجا فعال می‌شود."
    />
  );
}
