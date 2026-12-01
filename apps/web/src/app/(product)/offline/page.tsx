export const metadata = { title: "آفلاین" };

export default function OfflinePage() {
  return (
    <div className="container" style={{ textAlign: "center", paddingBlock: "var(--space-7)" }}>
      <h1>اتصال ضعیفه…</h1>
      <p className="muted">
        به نظر می‌رسد آفلاین هستی. وقتی اتصال برگشت، دوباره تلاش کن. بلیت‌هایت همیشه در دسترس‌اند.
      </p>
    </div>
  );
}
