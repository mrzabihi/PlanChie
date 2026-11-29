import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: {
    default: "پلن چیه؟",
    template: "%s · پلن چیه؟",
  },
  description: "از یه کاری کنیم، یه پلن واقعی. کشف تجربه‌ها و ساختن پلن با هم.",
  applicationName: "پلن چیه؟",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "پلن چیه؟", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#c6a154",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa-IR" dir="rtl">
      <body>
        <a href="#main" className="skip-link">
          رفتن به محتوای اصلی
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
