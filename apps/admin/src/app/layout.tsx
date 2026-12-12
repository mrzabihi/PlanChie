import type { Metadata } from "next";
import "./globals.css";

/**
 * Admin Control Center root layout — a deliberately plain, internal-tool shell
 * (no marketing chrome, no service worker, no analytics). RTL Persian, brand
 * cream/ink palette, and explicitly noindex so it never enters search.
 */

export const metadata: Metadata = {
  title: { default: "مرکز کنترل پلن‌چیه؟", template: "%s · مرکز کنترل" },
  description: "مرکز کنترل ادمین پلن‌چیه؟",
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport = {
  themeColor: "#f6f0e6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa-IR" dir="rtl" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
