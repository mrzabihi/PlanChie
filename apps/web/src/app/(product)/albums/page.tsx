import { SectionShell } from "@/components/section-shell";
import { IconImage } from "@/components/ui/icons";

export const metadata = { title: "آلبوم تصاویر" };

export default function AlbumsPage() {
  return (
    <SectionShell
      icon={IconImage}
      title="آلبوم تصاویر"
      description="آلبوم تصاویر خاطره‌هایت به‌زودی فعال می‌شود."
    />
  );
}
