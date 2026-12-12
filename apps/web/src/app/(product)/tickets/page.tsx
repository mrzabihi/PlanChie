import { SectionShell } from "@/components/section-shell";
import { IconTicket } from "@/components/ui/icons";

export const metadata = { title: "بلیت‌های من" };

export default function TicketsPage() {
  return (
    <SectionShell
      icon={IconTicket}
      title="بلیت‌های من"
      description="بلیت‌های برنامه‌های تو به‌زودی اینجا جمع می‌شود."
    />
  );
}
