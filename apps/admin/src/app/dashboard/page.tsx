import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import LogoutButton from "./logout-button";

export const metadata = { title: "داشبورد" };

const ROLE_LABELS: Record<string, string> = {
  super_admin: "مدیر کل",
  finance_officer: "مسئول مالی",
  content_editor: "ویراستار محتوا",
  support_agent: "پشتیبانی",
  viewer: "ناظر",
};

export default async function DashboardPage() {
  const principal = await getCurrentAdmin();
  if (!principal) redirect("/login");
  if (principal.mustChangePassword) redirect("/setup");

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <h1>مرکز کنترل پلن‌چیه؟</h1>
          <p>خوش آمدی، {principal.username}</p>
        </div>
        <LogoutButton />
      </header>

      <section className="panel">
        <h2>نقش‌های دسترسی</h2>
        <ul className="chips">
          {principal.roles.map((role) => (
            <li key={role} className="chip">
              {ROLE_LABELS[role] ?? role}
            </li>
          ))}
        </ul>
        <p className="muted">
          فاز ۱ (بنیان) فعال است: احراز هویت مستقل، نشست امن، و ورود دو مرحله‌ای.
          ماژول‌های عملیاتی (کاربران، پلن‌ها، مالی، محتوا) در فازهای بعدی به این
          داشبورد افزوده می‌شوند.
        </p>
      </section>
    </main>
  );
}
