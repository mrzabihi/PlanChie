import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";

/** Entry point: route to the right admin surface based on session state. */
export default async function HomePage() {
  const principal = await getCurrentAdmin();
  if (!principal) redirect("/login");
  if (principal.mustChangePassword) redirect("/setup");
  redirect("/dashboard");
}
