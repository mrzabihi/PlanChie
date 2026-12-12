import { redirect } from "next/navigation";
import { readNeshanConfig } from "@planchie/core/geo";
import { getCurrentUser } from "@/lib/auth/current-user";
import { maskKey } from "@/lib/neshan/respond";
import { neshanCacheStats } from "@/lib/neshan/fetch";
import { NeshanAdmin, type NeshanAdminSnapshot } from "./neshan-admin";
import "./neshan-admin.css";

export const metadata = {
  title: "نقشه و مکان — پلن‌چیه؟",
  description: "پیکربندی سرویس نقشهٔ ایران (نشان) — کلید، سرویس‌ها و حافظهٔ موقت.",
};

/**
 * Neshan map & location administration. Server-side gate + honest snapshot:
 * the service key is masked, the map key shown as present/absent, and cache
 * stats come from the real in-process cache — never fabricated.
 */
export default async function NeshanAdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/neshan")}`);
  }
  if (user.role !== "admin") {
    redirect("/home");
  }

  const c = readNeshanConfig();
  const cache = neshanCacheStats();
  const snapshot: NeshanAdminSnapshot = {
    configured: c.configured,
    serviceKeyMasked: maskKey(c.serviceKey),
    mapKeyPresent: c.mapKey !== null,
    baseUrl: c.baseUrl,
    services: c.services,
    cache,
  };

  return <NeshanAdmin initial={snapshot} />;
}
