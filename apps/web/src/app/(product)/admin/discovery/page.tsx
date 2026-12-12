import { redirect } from "next/navigation";
import { collectDiscoveryContentSnapshot } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { DiscoveryContentAdmin } from "./discovery-content-admin";
import "./discovery-admin.css";

export const metadata = {
  title: "محتوای کشف — پلن‌چیه؟",
  description: "پنل عملیات محتوای کشف مکان/زمان",
};

/**
 * Discovery content operations (TD-11) — honest, read-only inspection surface.
 *
 * Content-manager edits (daily idea, occasion, destination, time shortcut,
 * image order) and the location-officer review queue are not yet wired to a
 * mutable store — the demo constellation is still hardcoded and the PG read
 * path is unwired. This page surfaces exactly that: the current demo/dev
 * universe, its aggregates, and the honest «ویرایش هنوز متصل نیست» note.
 */
export default async function DiscoveryAdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/discovery")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }
  const snapshot = collectDiscoveryContentSnapshot(Date.now());
  return <DiscoveryContentAdmin snapshot={snapshot} />;
}
