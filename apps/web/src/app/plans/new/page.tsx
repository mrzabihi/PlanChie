import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { NewPlanForm } from "./new-plan-form";

export const metadata = { title: "پلن جدید" };

export default async function NewPlanPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="container" style={{ maxWidth: 560 }}>
      <h1>پلن جدید</h1>
      <p className="muted">پلن به‌صورت پیش‌نویس ساخته می‌شود. بعداً می‌توانی منتشرش کنی.</p>
      <NewPlanForm />
    </div>
  );
}
