import { redirect } from "next/navigation";
import { seedMagazineDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { MagazineAdmin } from "./magazine-admin";
import "@/app/(marketing)/magazine.css";
import "./admin.css";

export const metadata = {
  title: "مدیریت مجله — پلن‌چیه؟",
  description: "صف بررسی، انتشار، ویترین و گزارش تبدیل مجله.",
};

/**
 * Editorial admin panel — app surface. Guests go to the login flow; members
 * without staff roles silently return home (server-side gate, never just a
 * UI hide).
 */
export default async function MagazineAdminPage() {
  seedMagazineDemo();
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/magazine")}`);
  }
  if (user.role !== "admin" && user.role !== "curator") {
    redirect("/home");
  }
  return <MagazineAdmin isDev={process.env.NODE_ENV !== "production"} />;
}