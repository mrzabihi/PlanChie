import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { LogoutButton } from "./logout-button";

export const metadata = { title: "پروفایل" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="container" style={{ maxWidth: 560 }}>
      <h1>پروفایل</h1>
      <div className="card">
        <p className="muted">شناسهٔ کاربر</p>
        <p style={{ fontFamily: "monospace", direction: "ltr", textAlign: "right" }}>
          {user.userId}
        </p>
        <p className="muted" style={{ marginBlockStart: "var(--space-4)" }}>
          اطلاعات بیشتر پروفایل در نسخه‌های بعدی اضافه می‌شود.
        </p>
      </div>
      <div style={{ marginBlockStart: "var(--space-4)" }}>
        <LogoutButton />
      </div>
    </div>
  );
}
