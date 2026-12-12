import { SectionShell } from "@/components/section-shell";
import { IconFriends } from "@/components/ui/icons";

export const metadata = { title: "دوستان" };

export default function FriendsPage() {
  return (
    <SectionShell
      icon={IconFriends}
      title="دوستان"
      description="مدیریت دوستان و ارتباطات به‌زودی اینجا می‌آید."
    />
  );
}
