import { redirect } from "next/navigation";
import { getContentSnapshot, seedContentDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ContentAdmin } from "./content-admin";
import "./content.css";

export const metadata = {
  title: "محتوای ادمین — پلن‌چیه؟",
  description: "دسته‌ها، بنرها و پلن‌های ویژه — محتوای دیتامحور خانه و کشف.",
};

/**
 * Content administration (TD / «معماری محتوای ادمین») — category / banner /
 * featured-plan. Guests go to login; non-admins silently return home
 * (server-side gate, never just a UI hide).
 */
export default async function ContentAdminPage() {
  seedContentDemo();
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/content")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }
  const snapshot = getContentSnapshot();
  return <ContentAdmin snapshot={snapshot} />;
}
