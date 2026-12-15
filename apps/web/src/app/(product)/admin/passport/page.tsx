import { redirect } from "next/navigation";
import { listPassportStampsForAdmin, seedPassportDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { PassportAdmin } from "./passport-admin";
import "./passport-admin.css";

export const metadata = {
  title: "گذرنامه — پنل مدیریت پلن‌چیه؟",
  description: "دفتر مُهرهای تجربه — نمای مدیریتی کل سوابق اعضا.",
};

/**
 * Passport admin — the cross-user stamp ledger. This is the ONE surface allowed
 * to read everyone's stamps, so the server gate is strictly platform admin.
 * Guests go to login; non-admin members silently return home.
 */
export default async function PassportAdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/passport")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }

  seedPassportDemo();
  const snapshot = await listPassportStampsForAdmin();
  return <PassportAdmin snapshot={snapshot} />;
}
