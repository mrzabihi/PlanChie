import { redirect } from "next/navigation";
import { demoChannelAdminSnapshot } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ChannelsAdmin } from "./channels-admin";
import "./channels.css";

export const metadata = {
  title: "کانال‌های من — پلن‌چیه؟",
  description: "نمای عملیاتی کانال‌ها — پلن، نوبت، درخواست، درآمد و ورود.",
};

/**
 * Channel admin dashboard (CIMO phase 7) — «کانال‌های من».
 * Server-side gate: platform admin only. Guests go to login; non-admin
 * members silently return home.
 */
export default async function ChannelsAdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/channels")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }
  const snapshot = demoChannelAdminSnapshot(new Date());
  return <ChannelsAdmin snapshot={snapshot} />;
}
