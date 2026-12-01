import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/config/redirect";
import { LoginForm } from "./login-form";

export const metadata = { title: "ورود" };

/**
 * Auth entry point (`app.planchie.com/auth`).
 *
 * - If the user is already signed in, send them straight to the validated
 *   destination (or the app home) — no redundant login screen.
 * - Otherwise render the two-step phone + OTP form, carrying the validated
 *   `next` through so the user returns to where they came from after login.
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
      <LoginForm next={destination} />
    </div>
  );
}
