import { redirect } from "next/navigation";
import { listInvitesForAdmin, listGrantsForAdmin, seedInviteDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { InvitationsAdmin } from "./invitations-admin";
import "./invitations-admin.css";

export const metadata = {
  title: "دعوت‌نامه‌ها — پنل مدیریت پلن‌چیه؟",
  description: "دفتر دعوت‌ها و دسترسی‌های صادرشده.",
};

/**
 * Invitations admin — the whole invite + grant ledger, with the admin-only
 * cancel action. Server gate is strictly platform admin; guests go to login and
 * non-admin members silently return home.
 */
export default async function InvitationsAdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/invitations")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }

  seedInviteDemo();
  const invites = listInvitesForAdmin();
  const grants = listGrantsForAdmin();
  return <InvitationsAdmin invites={invites} grants={grants} />;
}
