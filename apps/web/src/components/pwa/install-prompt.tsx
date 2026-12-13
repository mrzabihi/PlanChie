"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * PWA install prompt — mobile-first, honest, and never fake.
 *
 * Behaviour:
 *  - Captures the real `beforeinstallprompt` event and holds it; the browser
 *    prompt is only fired when the user taps «نصب».
 *  - iOS Safari has no `beforeinstallprompt`; we show the real Share → Add to
 *    Home Screen instructions instead of a dead button.
 *  - Hidden when already installed (standalone display-mode), when the browser
 *    does not support install, and on sensitive routes (auth, checkout, plan
 *    creation, payment) where an overlay would interrupt a critical action.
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

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari exposes this non-standard flag.
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  // iPadOS 13+ reports as Macintosh with touch.
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iOS || iPadOs;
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

export function InstallPrompt() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  // `canInstall` flips true when the browser fires `beforeinstallprompt`, so the
  // visibility effect re-runs even though the event arrives after mount.
  const [canInstall, setCanInstall] = useState(false);
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const sensitive = SENSITIVE_PREFIXES.some((p) => pathname?.startsWith(p));

  // Capture the real install event (Android/Chrome/Edge).
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredRef.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      try {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch {
        /* ignore */
      }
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

    const iosDevice = isIos();
    setIos(iosDevice);

    const timer = window.setTimeout(() => {
      // Android: only when the browser actually offered install.
      // iOS: always (manual instructions), since there is no event.
      if (iosDevice || canInstall) setVisible(true);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [sensitive, pathname, canInstall]);

  // Focus + Escape + scroll lock while open.
  useEffect(() => {
    if (!visible) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [visible]);

  const dismiss = useCallback(() => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  }, []);

  const install = useCallback(async () => {
    const evt = deferredRef.current;
    if (!evt) return;
    await evt.prompt();
    const choice = await evt.userChoice;
    deferredRef.current = null;
    if (choice.outcome === "accepted") {
      // `appinstalled` will confirm; hide now to avoid a lingering overlay.
      setVisible(false);
    } else {
      dismiss();
    }
  }, [dismiss]);

  if (!visible || installed) return null;

  return (
    <div className="pwa-install" role="presentation">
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
        tabIndex={-1}
      >
        <div className="pwa-install__art" aria-hidden="true">
          <img src="/icons/icon-192.png" alt="" width={64} height={64} />
        </div>

        <h2 id="pwa-install-title" className="pwa-install__title">
          PlanChie? را روی گوشی‌ات داشته باش
        </h2>
        <p className="pwa-install__text">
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

        <div className="pwa-install__actions">
          {!ios ? (
            <button type="button" className="btn btn--primary pwa-install__cta" onClick={install}>
              نصب برنامه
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
