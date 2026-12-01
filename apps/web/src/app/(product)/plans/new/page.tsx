import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { NewPlanForm } from "./new-plan-form";

export const metadata = { title: "پلن جدید" };

export default async function NewPlanPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/plans/new"));

  return (
    <div className="container section">
      <header className="section-head">
        <h1>ساخت پلن</h1>
        <p className="prose">
          در سه قدم یک پلن بساز. پلن به‌صورت پیش‌نویس ذخیره می‌شود و بعداً می‌توانی منتشرش کنی.
        </p>
      </header>
      <NewPlanForm />
    </div>
  );
}
