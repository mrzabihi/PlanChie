import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeScript } from "@/components/theme/theme-script";
import { MotionScript } from "@/components/theme/motion-script";
import { MotionPreferenceProvider } from "@/components/motion/motion-preference-provider";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { KnitSplash } from "@/components/pwa/knit-splash";
import { SplashScript } from "@/components/pwa/splash-script";
import { NetworkStatus } from "@/components/pwa/network-status";
import { ToastProvider } from "@/components/ui/toast";
import { MotionProvider } from "@/components/motion/motion-provider";
import { BRAND_NAME_EN } from "@/lib/brand";

// Typography: Bonyan (the official PlanChie Persian typeface).
//
// The full Bonyan family (Light→Black) is self-hosted under
// /public/fonts/bonyan and wired via @font-face in globals.css. No network
// dependency on any font CDN (non-negotiable #14). If a weight is missing the
// CSS stack falls back to system fonts.

export const metadata: Metadata = {
  // Brand name is exactly `PlanChie?` (Latin `?`) for the default document
  // title, the PWA name, the bookmark and the browser tab. Content routes
  // (article / group / event) keep their own titles via the template.
  title: {
    default: BRAND_NAME_EN,
    template: `%s · ${BRAND_NAME_EN}`,
  },
  description:
    "پلن‌چیه؟ پلتفرم کشف تجربه و پلن‌سازی گروهی در تهران است؛ تجربه‌ها را کشف کن، با هم پلن بساز و واقعاً دور هم جمع شوید",
  applicationName: BRAND_NAME_EN,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: BRAND_NAME_EN, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: BRAND_NAME_EN,
    title: BRAND_NAME_EN,
    description: "کشف تجربه‌ها و ساختن پلن با هم؛ تهران",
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
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="fa-IR" dir="rtl" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <ThemeScript nonce={nonce} />
        <MotionScript nonce={nonce} />
        <SplashScript nonce={nonce} />
        <link
          rel="preload"
          href="/fonts/bonyan/Bonyan-Regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/bonyan/Bonyan-Bold.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      {/*
        suppressHydrationWarning on <body>: browser extensions (Grammarly,
        password managers, translators) inject attributes such as
        `data-gr-ext-installed` into <body> before React hydrates. That is a
        known, harmless mismatch — React only suppresses this element's own
        attribute diff, not its children.
      */}
      <body suppressHydrationWarning>
        {/* No-JS fallback: scroll-reveal content is hidden until JS adds
            `.is-visible`. Without JS it must still be readable. */}
        <noscript>
          <style>{`.reveal{opacity:1 !important;transform:none !important}`}</style>
        </noscript>
        <ThemeProvider>
          <MotionPreferenceProvider>
          <ToastProvider>
            <a href="#main" className="skip-link">
              رفتن به محتوای اصلی
            </a>
            <KnitSplash />
            <MotionProvider />
            {children}
            <NetworkStatus />
            <RegisterServiceWorker />
            <InstallPrompt />
          </ToastProvider>
          </MotionPreferenceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
