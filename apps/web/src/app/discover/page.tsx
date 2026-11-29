export const metadata = { title: "کشف" };

/**
 * Discover — guest-accessible (no signup required).
 * R1: placeholder. Real discovery + recommendation arrive in R3.
 */
export default function DiscoverPage() {
  return (
    <div className="container">
      <h1>کشف تجربه‌ها</h1>
      <p className="muted">
        به‌زودی می‌توانی تجربه‌ها را بر اساس جهان، بودجه، فاصله و زمان کشف کنی — بدون نیاز به
        ثبت‌نام.
      </p>
      <div className="card" style={{ marginBlockStart: "var(--space-4)" }}>
        <p className="muted">این بخش در نسخهٔ بعدی فعال می‌شود.</p>
      </div>
    </div>
  );
}
