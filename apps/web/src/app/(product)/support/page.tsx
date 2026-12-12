import { SectionShell } from "@/components/section-shell";
import { IconHelp } from "@/components/ui/icons";

export const metadata = { title: "پشتیبانی" };

export default function SupportPage() {
  return (
    <SectionShell
      icon={IconHelp}
      title="پشتیبانی"
      description="پشتیبانی و راهنمای پلن‌چیه؟ به‌زودی اینجا می‌آید."
    />
  );
}
