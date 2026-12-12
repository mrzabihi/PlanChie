import { redirect } from "next/navigation";
import {
  buildAdminReport,
  seedMagazineDemo,
  seedVideoDemo,
  seedMemoryDemo,
  seedLeagueDemo,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ReportsAdmin } from "./reports-admin";
import "./reports.css";

export const metadata = {
  title: "گزارش‌ساز — پلن‌چیه؟",
  description: "شاخص‌های گروه‌بندی‌شده، صف رسیدگی و خروجی CSV مجله.",
};

/**
 * Report builder — app surface (spec §10 + §12). Platform admin only; guests
 * go to login, non-admin members silently return home. Every number is derived
 * from the dev magazine store in `buildAdminReport`; nothing here is fabricated.
 */
export default async function ReportsAdminPage() {
  seedMagazineDemo();
  seedVideoDemo();
  seedMemoryDemo();
  seedLeagueDemo();

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/reports")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }

  const report = await buildAdminReport();
  return <ReportsAdmin report={report} isDev={process.env.NODE_ENV !== "production"} />;
}
