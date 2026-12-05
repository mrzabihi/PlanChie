import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { NewPlanForm } from "./new-plan-form";

export const metadata = { title: "پلن جدید" };

export default async function NewPlanPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/plans/new"));

  return (
    <div className="container">
      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">ساخت</span>
          <h1 className="page-head__title">ساخت پلن</h1>
          <p className="page-head__lead">
            در سه قدم یک پلن بساز. پلن به‌صورت پیش‌نویس ذخیره می‌شود و بعداً می‌توانی منتشرش کنی.
          </p>
        </div>
      </header>
      <NewPlanForm />
    </div>
  );
}
