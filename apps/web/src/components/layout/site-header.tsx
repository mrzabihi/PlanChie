import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * Site header. Server component — reads session server-side.
 * Guest browsing works: links are always visible; auth-only links appear when logged in.
 */
export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header
      style={{
        borderBlockEnd: "1px solid var(--color-border)",
        background: "var(--color-surface)",
      }}
    >
      <nav
        className="container"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingBlock: "var(--space-3)",
        }}
        aria-label="ناوبری اصلی"
      >
        <Link href="/" style={{ fontWeight: 700, fontSize: "1.15rem" }}>
          پلن چیه؟
        </Link>
        <div style={{ display: "flex", gap: "var(--space-4)", alignItems: "center" }}>
          <Link href="/discover">کشف</Link>
          {user ? (
            <>
              <Link href="/plans">پلن‌های من</Link>
              <Link href="/profile">پروفایل</Link>
            </>
          ) : (
            <Link href="/login" className="btn" style={{ minHeight: 36, paddingInline: 16 }}>
              ورود
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
