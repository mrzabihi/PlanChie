"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { loginHref } from "@/lib/config/redirect";

/**
 * Shared status-page shell + auth-aware actions.
 *
 * Both the 404 and the maintenance ("در حال به‌روزرسانی") surface share this
 * visual language: the same mascot slot, headline, subtitle and action row, so
 * the two status states read as one family instead of two ad-hoc pages.
 *
 * Every action is a real link to a real route: home, discovery (public), and
 * login. Auth routing is derived in exactly one place (useStatusPageActions)
 * from the server-resolved session — never read from localStorage or hardcoded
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
  /** The discovery ("کشف پلن‌ها") destination — public, no login needed. */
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
 *
 * Discovery is guest-accessible (non-negotiable #4), so «کشف پلن‌ها» is a real
 * link for everyone — it must never open a login gate. Only the login CTA is
 * auth-aware.
 */
export function useStatusPageActions(signedIn: boolean): StatusPageActions {
  return useMemo(
    () => ({
      homeHref: signedIn ? "/home" : "/",
      plansHref: "/discover",
      loginHref: loginHref("/home"),
      isGuest: !signedIn,
    }),
    [signedIn],
  );
}

// ── 404 ────────────────────────────────────────────────────────────────────

export function NotFoundPage({ signedIn, mascot }: { signedIn: boolean; mascot: ReactNode }) {
  const actions = useStatusPageActions(signedIn);

  return (
    <StatusPageLayout
      mascot={mascot}
      title="انگار این پلن وجود نداره، مطمئنی؟"
      subtitle="چون گشتم ولی این صفحه که دادی رو پیدا نکردم"
    >
      <Link href={actions.homeHref} className="btn">
        برگردیم به صفحه خونه
      </Link>
      <Link href={actions.plansHref} className="btn btn--ghost">
        کشف پلن‌ها
      </Link>
      {actions.isGuest && (
        <Link href={actions.loginHref} className="btn btn--ghost">
          ورود / ثبت‌نام
        </Link>
      )}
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
      subtitle="داریم یه چیز خوب برات آماده می‌کنیم؛ تا اون موقع می‌تونی به صفحه‌ی خونه برگردی"
    >
      <Link href={actions.homeHref} className="btn">
        برگردیم به صفحه خونه
      </Link>
      <Link href={actions.plansHref} className="btn btn--ghost">
        کشف پلن‌ها
      </Link>
      {actions.isGuest ? (
        <Link href={actions.loginHref} className="btn btn--ghost">
          ورود / ثبت‌نام
        </Link>
      ) : (
        <button type="button" className="btn btn--ghost" onClick={retry}>
          تلاش دوباره
        </button>
      )}
    </StatusPageLayout>
  );
}
