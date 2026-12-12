import { redirect } from "next/navigation";
import { seedMagazineDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { WriteStudio } from "./write-studio";
import "./write.css";

export const metadata = {
  title: "استودیوی نویسنده — مجلهٔ پلن‌چیه؟",
  description: "بنویس، برای بررسی بفرست و مطلبت را در مجلهٔ پلن‌چیه؟ منتشر کن.",
};

/**
 * The author studio — app surface (:app origin). Guests bounce to the
 * validated login flow and come straight back here.
 */
export default async function MagazineWritePage() {
  seedMagazineDemo();
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/magazine/write")}`);
  }
  return <WriteStudio />;
}