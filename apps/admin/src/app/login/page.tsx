import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import LoginForm from "./login-form";

export const metadata = { title: "ورود ادمین" };

export default async function LoginPage() {
  const principal = await getCurrentAdmin();
  // A fully set-up admin should not see the login form again.
  if (principal && !principal.mustChangePassword) redirect("/dashboard");
  if (principal?.mustChangePassword) redirect("/setup");
  return <LoginForm />;
}
