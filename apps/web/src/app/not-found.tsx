import { MotionMascot } from "@/components/system/motion-mascot";
import { NotFoundPage } from "@/components/system/status-page";
import { getCurrentUser } from "@/lib/auth/current-user";

export const metadata = { title: "صفحه پیدا نشد | پلن‌چیه؟" };

/**
 * Global 404. Rendered inside the root layout (lang="fa-IR" dir="rtl") with a
 * real 404 status (Next.js App Router `not-found` convention).
 *
 * Auth is resolved server-side (getCurrentUser) and passed down so the action
 * row is route-aware — guests see the landing as "home" and a login CTA, while
 * signed-in members go straight to their app home and discovery.
 */
export default async function NotFound() {
  const user = await getCurrentUser();
  const signedIn = !!user;

  return (
    <NotFoundPage
      signedIn={signedIn}
      mascot={
        <MotionMascot
          src="/planchie-v2/404.webp"
          still="/planchie-v2/404-still.webp"
          alt="چی‌یو، نشان زنده‌ی پلن‌چیه، گیج دنبال پلن گم‌شده می‌گردد"
        />
      }
    />
  );
}
