import Link from "next/link";

/**
 * Global 404. Persian, RTL, on-brand — replaces Next.js's default English page.
 * Rendered inside the root layout (which sets lang="fa-IR" dir="rtl").
 */
export default function NotFound() {
  return (
    <main id="main" className="container notfound">
      <div className="notfound__card card card--glass">
        <span className="notfound__code fa-num" aria-hidden="true">
          ۴۰۴
        </span>
        <h1 className="notfound__title">این صفحه پیدا نشد</h1>
        <p className="notfound__text">
          شاید آدرس عوض شده یا این پلن هنوز ساخته نشده. بیا از یک جای آشنا شروع کنیم.
        </p>
        <div className="notfound__actions">
          <Link href="/" className="btn">
            بازگشت به خانه
          </Link>
          <Link href="/discover" className="btn btn--ghost">
            کشف تجربه‌ها
          </Link>
        </div>
      </div>
    </main>
  );
}
