import { MotionMascot } from "@/components/system/motion-mascot";
import { UpdatingPage } from "@/components/system/status-page";
import { getCurrentUser } from "@/lib/auth/current-user";

export const metadata = {
  title: "در حال به‌روزرسانی هستیم | پلن‌چیه؟",
  robots: { index: false, follow: false },
};

/**
 * Maintenance / "در حال به‌روزرسانی" surface. Shares the status-page layout
 * with the 404 so both states read as one family.
 *
 * The live gate remains the edge middleware (see lib/config/maintenance.ts),
 * which serves a self-contained 503 HTML page even when the app is down. This
 * React page is the richer surface reached at /maintenance; "تلاش دوباره"
 * reloads it so an operator (or a returning visitor) can re-check the gate.
 */
export default async function MaintenancePage() {
  const user = await getCurrentUser();
  const signedIn = !!user;

  return (
    <UpdatingPage
      signedIn={signedIn}
      mascot={
        <MotionMascot
          src="/planchie-v2/maintenance.webp"
          still="/planchie-v2/maintenance-still.webp"
          alt="پلن‌چیه؟ در حال به‌روزرسانی"
        />
      }
    />
  );
}
