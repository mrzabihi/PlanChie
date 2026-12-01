import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeScript } from "@/components/theme/theme-script";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { ToastProvider } from "@/components/ui/toast";

// Typography: Vazirmatn (body) + Dana (headings).
//
// We load Vazirmatn at RUNTIME via a stylesheet link rather than
// `next/font/google`, so the production build has no network dependency on
// Google Fonts (non-negotiable #14: the product must build and run without a
// critical external dependency). The browser fetches the font; if it is
// unavailable, the CSS font stack falls back to system fonts.
//
// Follow-up: self-host the licensed Dana + Vazirmatn woff2 files under
// /public/fonts and switch to `next/font/local` (see docs/deployment).

export const metadata: Metadata = {
  title: {
    default: "پلن چیه؟ — از یه کاری کنیم، یه پلن واقعی",
    template: "%s · پلن چیه؟",
  },
  description:
    "پلن چیه؟ پلتفرم کشف تجربه و پلن‌سازی گروهی در تهران است. تجربه‌ها را کشف کن، با هم پلن بساز و واقعاً دور هم جمع شوید.",
  applicationName: "پلن چیه؟",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "پلن چیه؟", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "پلن چیه؟",
    title: "پلن چیه؟ — از یه کاری کنیم، یه پلن واقعی",
    description: "کشف تجربه‌ها و ساختن پلن با هم. تهران.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f0e6" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Root layout — the shared document shell only.
 *
 * The two product surfaces (landing vs app) each provide their own chrome
 * (header / footer / bottom-nav) via their route-group layouts:
 *   • (marketing) → marketing header + footer
 *   • (product)   → app header + bottom nav
 *   • (auth)      → minimal auth shell
 *
 * This keeps the landing and the app visually and structurally distinct while
 * sharing the document, theme, fonts, and service worker.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa-IR" dir="rtl" suppressHydrationWarning>
      <head>
        <ThemeScript />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css"
        />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>
            <a href="#main" className="skip-link">
              رفتن به محتوای اصلی
            </a>
            {children}
            <RegisterServiceWorker />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
