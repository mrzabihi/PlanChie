"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BRAND_NAME_EN } from "@/lib/brand";

/**
 * PWA install prompt — mobile-first, honest, and never fake.
 *
 * Behaviour:
 *  - Captures the real `beforeinstallprompt` event and holds it; the browser
 *    prompt is only fired when the user taps «نصب برنامه».
 *  - iOS Safari has no `beforeinstallprompt`; we show the real Share → Add to
 *    Home Screen instructions instead of a dead button.
 *  - Desktop (Windows / macOS): a centred dialog with two equal buttons. When
 *    the browser offers a direct install we call `prompt()`; on macOS Safari
 *    we show the real «Add to Dock» steps; otherwise we offer an honest
 *    bookmark guide (Ctrl+D / ⌘D) — never presented as a PWA install.
 *  - Hidden when already installed (standalone display-mode) and on sensitive
 *    routes (auth, checkout, plan creation, payment) where an overlay would
 *    interrupt a critical action.
 *  - Dismissal is remembered in localStorage so it does not nag every visit;
 *    a later visit after a cooldown may offer it again.
 *  - Success is announced only after the browser's `appinstalled` event.
 */

const DISMISS_KEY = "planchie.pwa.install.dismissedAt";
const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const SHOW_DELAY_MS = 3500; // let the page become usable first

/** Routes where an install overlay must never appear. */
const SENSITIVE_PREFIXES = [
  "/auth",
  "/login",
  "/plans/new",
  "/checkout",
  "/payment",
  "/invite",
  "/scan",
];

/** The brand name is exactly this 9-character string (Latin `?`). */
const BRAND_NAME = BRAND_NAME_EN;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Platform = "ios" | "android" | "macos" | "windows" | "other-desktop";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari exposes this non-standard flag.
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other-desktop";
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  // iPadOS 13+ reports as Macintosh with touch.
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (iOS || iPadOs) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Macintosh|Mac OS X/i.test(ua)) return "macos";
  if (/Windows/i.test(ua)) return "windows";
  return "other-desktop";
}

/** Safari on macOS (not Chrome/Edge/Firefox, which include "Safari" in UA). */
function isMacSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /Macintosh|Mac OS X/i.test(ua) &&
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|Edg|OPR|Firefox|FxiOS/i.test(ua)
  );
}

/** Major Safari version, or 0 when unknown. */
function safariMajorVersion(): number {
  if (typeof navigator === "undefined") return 0;
  const m = navigator.userAgent.match(/Version\/(\d+)(?:\.\d+)?/);
  return m ? Number(m[1]) : 0;
}

/** Safari 17+ on macOS supports «Add to Dock». */
function supportsAddToDock(): boolean {
  return isMacSafari() && safariMajorVersion() >= 17;
}

function recentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && Date.now() - at < COOLDOWN_MS;
  } catch {
    return false;
  }
}

function rememberDismissal(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/** Brand name rendered LTR inside the RTL Persian UI (keeps `?` on the right). */
function BrandName() {
  return (
    <bdi dir="ltr" lang="en" className="pwa-install__brand">
      {BRAND_NAME}
    </bdi>
  );
}

export function InstallPrompt() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other-desktop");
  const [installed, setInstalled] = useState(false);
  // `canInstall` flips true when the browser fires `beforeinstallprompt`, so the
  // visibility effect re-runs even though the event arrives after mount.
  const [canInstall, setCanInstall] = useState(false);
  const [guide, setGuide] = useState<"none" | "dock" | "bookmark">("none");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const sensitive = SENSITIVE_PREFIXES.some((p) => pathname?.startsWith(p));
  const desktop = platform === "macos" || platform === "windows" || platform === "other-desktop";
  const ios = platform === "ios";
  const addToDock = desktop && supportsAddToDock();

  // Capture the real install event (Android/Chrome/Edge/desktop Chromium).
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      // Hold the event once; a consumed event is never reused.
      if (deferredRef.current) return;
      deferredRef.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
      // Direct install is now available — drop any fallback guide.
      setGuide("none");
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      rememberDismissal();
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Decide whether to offer install, after the page is usable.
  useEffect(() => {
    if (sensitive) {
      setVisible(false);
      return;
    }
    if (isStandalone() || recentlyDismissed()) return;

    const detected = detectPlatform();
    setPlatform(detected);

    const timer = window.setTimeout(() => {
      // Mobile keeps the existing policy: iOS always (manual instructions),
      // Android only when the browser actually offered install.
      // Desktop always offers the dialog — with a real guide when direct
      // install is not available (absence of the event ≠ already installed).
      if (detected === "ios" || detected === "android") {
        if (detected === "ios" || canInstall) setVisible(true);
      } else {
        setVisible(true);
      }
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [sensitive, pathname, canInstall]);

  const dismiss = useCallback(() => {
    setVisible(false);
    setGuide("none");
    rememberDismissal();
  }, []);

  // Focus trap + Escape + scroll lock + focus return while open.
  useEffect(() => {
    if (!visible) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const focusables = (): HTMLElement[] => {
      const panel = panelRef.current;
      if (!panel) return [];
      return Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        e.preventDefault();
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (active === first || active === panelRef.current || !active) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      const target = returnFocusRef.current;
      if (target && typeof target.focus === "function") target.focus();
    };
  }, [visible, dismiss]);

  const install = useCallback(async () => {
    const evt = deferredRef.current;
    if (!evt || busy) return;
    setBusy(true);
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      // The event is consumed — never reuse it.
      deferredRef.current = null;
      setCanInstall(false);
      if (choice.outcome === "accepted") {
        // `appinstalled` will confirm; hide now to avoid a lingering overlay.
        setVisible(false);
      } else {
        dismiss();
      }
    } catch {
      // A rejected prompt is not success; keep the dialog open so the user
      // can choose «بعداً» or retry.
    } finally {
      setBusy(false);
    }
  }, [busy, dismiss]);

  const copyName = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(BRAND_NAME);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable — the name is still selectable */
    }
  }, []);

  if (!visible || installed) return null;

  const primaryLabel = canInstall
    ? "نصب برنامه"
    : addToDock
      ? "راهنمای افزودن به Dock"
      : "راهنمای ذخیرهٔ بوکمارک";

  const onPrimary = () => {
    if (canInstall) {
      void install();
      return;
    }
    setGuide((g) => (g === "none" ? (addToDock ? "dock" : "bookmark") : "none"));
  };

  // Match the copy to the real browser capability: never promise an install
  // the browser cannot perform.
  const desktopText = canInstall
    ? "برنامه رو روی کامپیوترت نصب کن تا مستقیم از دسکتاپ بهش دسترسی داشته باشی"
    : addToDock
      ? "برنامه رو به Dock اضافه کن تا همیشه در دسترست باشه"
      : "این صفحه رو بوکمارک کن تا همیشه در دسترست باشه";

  const bookmarkShortcut = platform === "macos" ? "⌘D" : "Ctrl+D";

  return (
    <div
      className={["pwa-install", desktop ? "pwa-install--desktop" : "pwa-install--mobile"]
        .filter(Boolean)
        .join(" ")}
      role="presentation"
    >
      <button
        type="button"
        className="pwa-install__backdrop"
        onClick={dismiss}
        aria-label="بستن پیشنهاد نصب"
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        className="pwa-install__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-install-title"
        aria-describedby="pwa-install-text"
        tabIndex={-1}
      >
        <div className="pwa-install__art" aria-hidden="true">
          <img src="/icons/icon-192.png" alt="" width={64} height={64} />
        </div>

        {desktop ? (
          <>
            <h2 id="pwa-install-title" className="pwa-install__title">
              <BrandName />
            </h2>
            <p id="pwa-install-text" className="pwa-install__text">
              {desktopText}
            </p>

            {guide === "dock" ? (
              <div className="pwa-install__guide">
                <p className="pwa-install__guide-step">
                  <span className="pwa-install__ios-num" aria-hidden="true">۱</span>
                  <span>
                    {safariMajorVersion() >= 18
                      ? "دکمهٔ اشتراک‌گذاری (Share) را در نوار ابزار Safari بزن"
                      : "از منوی File گزینهٔ Add to Dock را انتخاب کن"}
                  </span>
                </p>
                <p className="pwa-install__guide-step">
                  <span className="pwa-install__ios-num" aria-hidden="true">۲</span>
                  <span>
                    {safariMajorVersion() >= 18
                      ? "«Add to Dock» را انتخاب کن"
                      : "در پنجرهٔ بازشده «Add» را بزن"}
                  </span>
                </p>
                <div className="pwa-install__name-row">
                  <span className="pwa-install__name-label">نام پیشنهادی برنامه</span>
                  <code className="pwa-install__name" dir="ltr" lang="en">
                    {BRAND_NAME}
                  </code>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={copyName}>
                    {copied ? "کپی شد" : "کپی نام"}
                  </button>
                </div>
              </div>
            ) : null}

            {guide === "bookmark" ? (
              <div className="pwa-install__guide">
                <p className="pwa-install__guide-step">
                  <span className="pwa-install__ios-num" aria-hidden="true">۱</span>
                  <span>
                    کلید <kbd dir="ltr">{bookmarkShortcut}</kbd> را بزن تا این صفحه بوکمارک شود
                  </span>
                </p>
                <p className="pwa-install__guide-step">
                  <span className="pwa-install__ios-num" aria-hidden="true">۲</span>
                  <span>در پنجرهٔ بوکمارک، نام را <bdi dir="ltr" lang="en">{BRAND_NAME}</bdi> بگذار</span>
                </p>
                <p className="pwa-install__guide-note">
                  بوکمارک فقط میان‌بر مرورگر است، نه نصب برنامه روی سیستم‌عامل.
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <h2 id="pwa-install-title" className="pwa-install__title">
              <BrandName /> را روی گوشی‌ات داشته باش
            </h2>
            <p id="pwa-install-text" className="pwa-install__text">
              یک‌بار اضافه کن، بعد مثل یک برنامه بازش کن؛ سریع‌تر و بدون نوار مرورگر
            </p>

            {ios ? (
              <div className="pwa-install__ios">
                <p className="pwa-install__ios-step">
                  <span className="pwa-install__ios-num" aria-hidden="true">۱</span>
                  <span>دکمهٔ اشتراک‌گذاری (Share) را در پایین صفحه بزن</span>
                </p>
                <p className="pwa-install__ios-step">
                  <span className="pwa-install__ios-num" aria-hidden="true">۲</span>
                  <span>«افزودن به صفحهٔ اصلی» را انتخاب کن</span>
                </p>
              </div>
            ) : null}
          </>
        )}

        <div className="pwa-install__actions">
          {desktop || !ios ? (
            <button
              type="button"
              className="btn btn--primary pwa-install__cta"
              onClick={onPrimary}
              disabled={busy}
              aria-expanded={desktop && !canInstall ? guide !== "none" : undefined}
            >
              {desktop ? primaryLabel : "نصب برنامه"}
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost pwa-install__later" onClick={dismiss}>
            بعداً
          </button>
        </div>
      </div>
    </div>
  );
}
