import Link from "next/link";
import { redirect } from "next/navigation";
import { listMyPlans } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";

export const metadata = { title: "پلن‌های من" };

const STATUS_LABEL: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار بازبینی",
  published: "منتشرشده",
  rejected: "ردشده",
  full: "پر",
  in_progress: "در حال اجرا",
  completed: "تمام‌شده",
  cancelled: "لغوشده",
  archived: "بایگانی",
};

export default async function MyPlansPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/plans"));

  const plans = await listMyPlans(user.userId);

  return (
    <div className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBlockEnd: "var(--space-4)",
        }}
      >
        <h1 style={{ margin: 0 }}>پلن‌های من</h1>
        <Link href="/plans/new" className="btn">
          پلن جدید
        </Link>
      </div>

      {plans.length === 0 ? (
        <div className="card" style={{ textAlign: "center", paddingBlock: "var(--space-7)" }}>
          <p className="muted">هنوز پلنی نساخته‌ای.</p>
          <Link href="/plans/new" className="btn" style={{ marginBlockStart: "var(--space-4)" }}>
            اولین پلنت را بساز
          </Link>
        </div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "var(--space-3)" }}>
          {plans.map((p) => (
            <li key={p.id} className="card">
              <Link
                href={`/plans/${p.id}`}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "var(--space-3)",
                  color: "inherit",
                  textDecoration: "none",
                }}
              >
                <strong>{p.title}</strong>
                <span className="muted" style={{ fontSize: "0.85rem" }}>
                  {STATUS_LABEL[p.status] ?? p.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
