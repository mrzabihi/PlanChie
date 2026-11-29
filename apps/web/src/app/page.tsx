import Link from "next/link";

export default function HomePage() {
  return (
    <div className="container">
      <section style={{ paddingBlock: "var(--space-7)", textAlign: "center" }}>
        <h1 style={{ fontSize: "2rem" }}>از یه کاری کنیم، یه پلن واقعی</h1>
        <p className="muted" style={{ fontSize: "1.1rem", maxWidth: 480, marginInline: "auto" }}>
          تجربه‌ها را کشف کن، با دوستانت هماهنگ شو، و یه پلن واقعی بساز.
        </p>
        <div
          style={{
            display: "flex",
            gap: "var(--space-3)",
            justifyContent: "center",
            marginBlockStart: "var(--space-5)",
            flexWrap: "wrap",
          }}
        >
          <Link href="/discover" className="btn">
            کشف تجربه‌ها
          </Link>
          <Link href="/plans/new" className="btn btn--ghost">
            ساخت پلن
          </Link>
        </div>
      </section>

      <section className="card" style={{ marginBlockStart: "var(--space-5)" }}>
        <h2>هفت جهان تجربه</h2>
        <p className="muted">
          آرامش، ماجراجویی، اجتماعی، خلاقیت، فرهنگ، طبیعت، شبانه — هر پلن در یکی از این جهان‌ها
          جای می‌گیرد.
        </p>
      </section>
    </div>
  );
}
