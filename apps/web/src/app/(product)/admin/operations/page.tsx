import { redirect } from "next/navigation";
import { demoOperationsSnapshot } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { OperationsAdmin } from "./operations-admin";
import "./operations.css";

export const metadata = {
  title: "مرکز عملیات — پلن‌چیه؟",
  description: "پنل عملیات زندهٔ پلتفرم — «همین الان چه خبره؟»",
};

/**
 * Platform operations center (CIMO phase 7) — «همین الان چه خبره؟».
 * Server-side gate: platform admin only (fine-grained ops roles are a later
 * auth-model expansion, not yet in USER_ROLES). Guests go to login; non-admin
 * members silently return home.
 */
export default async function OperationsAdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/operations")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }
  const snapshot = demoOperationsSnapshot(new Date());
  return <OperationsAdmin snapshot={snapshot} />;
}
