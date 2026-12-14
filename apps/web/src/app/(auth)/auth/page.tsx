import { redirect } from "next/navigation";
import { devOtpLength } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/config/redirect";
import { BRAND_CONCEPT_FA } from "@/lib/brand";
import { HeroImage } from "@/components/brand/hero-image";
import { LoginForm } from "./login-form";

export const metadata = { title: "ورود" };

/**
 * Auth entry point (`app.planchie.com/auth`).
 *
 * - If the user is already signed in, send them straight to the validated
 *   destination (or the app home) — no redundant login screen.
 * - Otherwise render the two-step phone + OTP form, carrying the validated
 *   `next` through so the user returns to where they came from after login.
 *
 * Desktop: brand narrative (hero scene + concept line) beside the glass
 * card — the image never covers the form or its controls. Mobile: form
 * first, a small scene above it.
 */
export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const destination = safeNextPath(next);

  const user = await getCurrentUser();
  if (user) redirect(destination);

  return (
    <div className="auth-shell">
      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-aside__frame">
          <HeroImage
            concept="01-world-in-your-hand"
            alt=""
            priority
            maxWidth={520}
            sizes="(min-width: 1024px) 520px, 64vw"
            className="auth-aside__art"
          />
        </div>
        <p className="auth-aside__line">{BRAND_CONCEPT_FA}</p>
      </aside>
      <LoginForm next={destination} otpLength={devOtpLength()} />
    </div>
  );
}
