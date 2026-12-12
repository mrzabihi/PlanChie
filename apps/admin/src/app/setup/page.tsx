import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import SetupForm from "./setup-form";

export const metadata = { title: "راه‌اندازی اولیه" };

export default async function SetupPage() {
  const principal = await getCurrentAdmin();
  if (!principal) redirect("/login");
  if (!principal.mustChangePassword) redirect("/dashboard");
  return <SetupForm />;
}
