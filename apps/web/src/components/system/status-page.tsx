"use client";

import { useMemo, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

/**
 * Shared status-page shell + auth-aware actions + the guest gate modal.
 *
 * Both the 404 and the maintenance ("در حال به‌روزرسانی") surface share this
 * visual language: the same mascot slot, headline, subtitle and action row, so
 * the two status states read as one family instead of two ad-hoc pages.
 *
 * Auth routing is derived in exactly one place (useStatusPageActions) and is
 * passed in from the server page — never read from localStorage or hardcoded
 * per button.
 */

interface StatusPageLayoutProps {
  mascot: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** Shared visual shell: mascot → headline → subtitle → action row. */
export function StatusPageLayout({ mascot, title, subtitle, children }: StatusPageLayoutProps) {
  return (
    <main id="main" className="status">
      <div className="status__inner">
        {mascot}
        <h1 className="status__title">{title}</h1>
        <p className="status__text">{subtitle}</p>
        <div className="status__actions">{children}</div>
      </div>
    </main>
  );
}

export interface StatusPageActions {
  /** Primary "home" destination — landing for guests, app home for members. */
  homeHref: string;
  /** The discovery ("کشف پلن‌ها") destination. */
  plansHref: string;
  /** Login route with the project's `next` return target. */
  loginHref: string;
  /** Whether the visitor has no session (guest). */
  isGuest: boolean;
}

/**
 * Single source of truth for the auth-aware routing decisions shared by the
 * status pages. `signedIn` comes from the server (getCurrentUser), never from
 * the client.
 */
export function useStatusPageActions(signedIn: boolean): StatusPageActions {
  return useMemo(
    () => ({
      homeHref: signedIn ? "/home" : "/",
      plansHref: "/discover",
      loginHref: "/auth?next=/home",
      isGuest: !signedIn,
    }),
    [signedIn],
  );
}

// ── Guest gate modal ───────────────────────────────────────────────────────

function focusableWithin(root: HTMLElement): HTMLElement[] {
  const selector = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(",");
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.getAttribute("aria-hidden") !== "true" && el.offsetParent !== null,
  );
}

export function PlanGateModal({
  open,
  onClose,
  loginHref,
}: {
  open: boolean;
  onClose: () => void;
  loginHref: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Initial focus lands on the dialog's close control (first interactive
    // element) so keyboard users start inside the modal.
    const frame = requestAnimationFrame(() => closeRef.current?.focus());

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusable = focusableWithin(panelRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
      // Return focus to the trigger that opened the modal.
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="pgm" role="dialog" aria-modal="true" aria-labelledby="pgm-title" aria-describedby="pgm-desc">
      <button type="button" className="pgm__backdrop" aria-label="بستن" onClick={onClose} />
      <div className="pgm__panel" ref={panelRef}>
        <button
          type="button"
          className="pgm__close"
          ref={closeRef}
          onClick={onClose}
          aria-label="بستن پنجره"
        >
          <span aria-hidden="true">×</span>
        </button>
        <h2 id="pgm-title" className="pgm__title">
          وارد حساب کاربریت شو
        </h2>
        <p id="pgm-desc" className="pgm__desc">
          برای دیدن پلن‌ها باید وارد بشی یا ثبت‌نام کنی.
        </p>
        <div className="pgm__actions">
          <Link href={loginHref} className="btn" onClick={onClose}>
            ورود / ثبت‌نام
          </Link>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            الان نه، بعداً
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 404 ────────────────────────────────────────────────────────────────────

export function NotFoundPage({ signedIn, mascot }: { signedIn: boolean; mascot: ReactNode }) {
  const [modalOpen, setModalOpen] = useState(false);
  const actions = useStatusPageActions(signedIn);

  return (
    <StatusPageLayout
      mascot={mascot}
      title="انگار این پلن وجود نداره، مطمئنی؟"
      subtitle="چون گشتم ولی این صفحه که دادی رو پیدا نکردم."
    >
      <Link href={actions.homeHref} className="btn">
        برگردیم به صفحه خونه
      </Link>
      {signedIn ? (
        <Link href={actions.plansHref} className="btn btn--ghost">
          کشف پلن‌ها
        </Link>
      ) : (
        <button type="button" className="btn btn--ghost" onClick={() => setModalOpen(true)}>
          کشف پلن‌ها
        </button>
      )}
      {actions.isGuest && (
        <Link href={actions.loginHref} className="btn btn--ghost">
          ورود / ثبت‌نام
        </Link>
      )}
      <PlanGateModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        loginHref={actions.loginHref}
      />
    </StatusPageLayout>
  );
}

// ── Maintenance / "در حال به‌روزرسانی" ─────────────────────────────────────

export function UpdatingPage({ signedIn, mascot }: { signedIn: boolean; mascot: ReactNode }) {
  const actions = useStatusPageActions(signedIn);

  function retry() {
    // No redirect — just reload the current page to re-check the gate.
    window.location.reload();
  }

  return (
    <StatusPageLayout
      mascot={mascot}
      title="در حال به‌روزرسانی هستیم"
      subtitle="داریم یه چیز خوب برات آماده می‌کنیم؛ تا اون موقع می‌تونی به صفحه‌ی خونه برگردی."
    >
      <Link href={actions.homeHref} className="btn">
        برگردیم به صفحه خونه
      </Link>
      <button type="button" className="btn btn--ghost" onClick={retry}>
        تلاش دوباره
      </button>
    </StatusPageLayout>
  );
}
