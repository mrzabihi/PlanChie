"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { AuthorizedInvite, InviteShell } from "@planchie/core";

/**
 * Invitation page (JTBD J2). Two states:
 *   • locked — the public shell only (logo, lock, teaser). No plan title/cover/
 *     time/location ever renders here.
 *   • unlocked — the event card: topic-matched illustration, title, Jalali
 *     date/time, allowed public location, host, and ONE role-appropriate CTA.
 *
 * Deliberately NO QR on this page. A QR here would be a decorative share code,
 * not an admission credential — the real, scannable QR lives only on the
 * admission ticket page (`/tickets/[id]`), issued to an eligible participant.
 * This page is the *invitation*, not the *ticket*.
 */

interface Props {
  id: string;
  shell: InviteShell;
  inviteUrl: string;
  initialInvite: AuthorizedInvite | null;
  /** Server-resolved sticker URL for the plan's explicit art choice. */
  stickerSrc: string | null;
}

export default function InviteClient({ id, shell, inviteUrl, initialInvite, stickerSrc }: Props) {
  const [invite, setInvite] = useState<AuthorizedInvite | null>(initialInvite);
  const [modalOpen, setModalOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function unlock(pw?: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/invites/${id}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pw ? { password: pw } : {}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        invite?: AuthorizedInvite;
        message_fa?: string;
      };
      if (!res.ok) {
        setError(data.message_fa ?? "باز کردن دعوت ممکن نشد.");
        return;
      }
      if (!data.invite) {
        setError("باز کردن دعوت ممکن نشد.");
        return;
      }
      setInvite(data.invite);
      setModalOpen(false);
      setPassword("");
    } catch {
      setError("مشکل در اتصال. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  if (invite) {
    return <InviteCard invite={invite} inviteUrl={inviteUrl} stickerSrc={stickerSrc} />;
  }

  const blocked = shell.cancelled
    ? "این دعوت لغو شده است."
    : shell.expired
      ? "این دعوت منقضی شده است."
      : shell.exhausted
        ? "ظرفیت این دعوت تکمیل شده است."
        : null;

  return (
    <div className="ivt-shell">
      <div className="ivt-card ivt-card--locked">
        <div className="ivt-card__mark" aria-hidden="true">
          <Image src="/brand/logo-mark.png" alt="" width={34} height={56} priority />
          <Image
            src="/brand/logo-mark-night.png"
            alt=""
            width={34}
            height={56}
            className="brand__mark brand__mark--night"
          />
        </div>

        <div className="ivt-card__lock" aria-hidden="true">
          <LockIcon />
        </div>

        <h1 className="ivt-card__title">یه دعوت منتظرته</h1>
        <p className="ivt-card__teaser">{shell.teaser}</p>

        {blocked ? (
          <p className="ivt-card__blocked" role="alert">
            {blocked}
          </p>
        ) : (
          <button
            type="button"
            className="btn ivt-card__cta"
            onClick={() => (shell.locked ? setModalOpen(true) : unlock())}
          >
            {shell.locked ? "باز کردن دعوت" : "مشاهده دعوت"}
          </button>
        )}
      </div>

      {modalOpen && (
        <div
          className="ivt-modal"
          role="dialog"
          aria-modal="true"
          aria-label="باز کردن دعوت"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setModalOpen(false);
              setError(null);
            }
          }}
        >
          <button
            type="button"
            className="ivt-modal__backdrop"
            aria-label="بستن"
            onClick={() => {
              setModalOpen(false);
              setError(null);
            }}
          />
          <div className="ivt-modal__panel">
            <h2 className="ivt-modal__title">رمز دعوت رو وارد کن</h2>

            <div className="ivt-modal__field">
              <label htmlFor="invite-password" className="sr-only">
                رمز دعوت
              </label>
              <input
                id="invite-password"
                type={showPassword ? "text" : "password"}
                inputMode="text"
                autoComplete="off"
                autoFocus
                placeholder="رمز دعوت"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && password && !busy) unlock(password);
                }}
              />
              <button
                type="button"
                className="ivt-modal__toggle"
                onClick={() => setShowPassword((s) => !s)}
                aria-pressed={showPassword}
              >
                {showPassword ? "پنهان" : "نمایش"}
              </button>
            </div>

            {error && (
              <p className="ivt-modal__error" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              className="btn ivt-modal__submit"
              disabled={busy || password.length < 1}
              onClick={() => unlock(password)}
            >
              {busy ? "در حال بررسی…" : "باز کردن دعوت"}
            </button>

            <button
              type="button"
              className="ivt-modal__cancel"
              onClick={() => {
                setModalOpen(false);
                setError(null);
              }}
            >
              بازگشت
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function InviteCard({
  invite,
  inviteUrl,
  stickerSrc,
}: {
  invite: AuthorizedInvite;
  inviteUrl: string;
  stickerSrc: string | null;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: invite.title, url: inviteUrl });
        return;
      } catch {
        // user cancelled — fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  const when = formatRange(invite.startAt, invite.endAt);
  const isPublic = invite.visibility === "public";

  return (
    <div className="ivt-shell ivt-shell--open">
      <article className="ivt-card ivt-card--open">
        {/* Event image — the visual focus. Topic-matched sticker when the plan
            has an explicit choice; otherwise a branded illustration band. */}
        <div className="ivt-card__cover">
          {stickerSrc ? (
            <div className="ivt-card__cover-art">
              <img src={stickerSrc} alt="" className="ivt-card__cover-img" />
            </div>
          ) : invite.coverUrl ? (
            <img src={invite.coverUrl} alt="" className="ivt-card__cover-img" />
          ) : (
            <div className="ivt-card__cover--fallback" aria-hidden="true">
              <Image src="/brand/logo-mark.png" alt="" width={44} height={72} />
              <Image
                src="/brand/logo-mark-night.png"
                alt=""
                width={44}
                height={72}
                className="brand__mark brand__mark--night"
              />
            </div>
          )}
          <span className="ivt-card__badge">
            {isPublic ? "رویداد عمومی" : "دعوت خصوصی"}
          </span>
        </div>

        <div className="ivt-card__body">
          <h1 className="ivt-card__title ivt-card__title--open">{invite.title}</h1>

          <dl className="ivt-card__meta">
            {when && (
              <div className="ivt-card__meta-row">
                <dt>
                  <CalendarIcon />
                  <span className="sr-only">زمان</span>
                </dt>
                <dd>{when}</dd>
              </div>
            )}
            {invite.locationSummary && (
              <div className="ivt-card__meta-row">
                <dt>
                  <PinIcon />
                  <span className="sr-only">مکان</span>
                </dt>
                <dd>{invite.locationSummary}</dd>
              </div>
            )}
            {invite.hostName && (
              <div className="ivt-card__meta-row">
                <dt>
                  <UserIcon />
                  <span className="sr-only">میزبان</span>
                </dt>
                <dd>{invite.hostName}</dd>
              </div>
            )}
          </dl>

          {/* ONE primary CTA — the action the recipient should take now. */}
          <div className="ivt-card__actions">
            <Link href={`/plans/${invite.planId}`} className="btn ivt-card__primary">
              دیدن جزئیات و پاسخ به دعوت
            </Link>
          </div>

          {/* Secondary: share the invitation link (not a ticket, not a QR). */}
          <button type="button" className="ivt-card__share" onClick={share}>
            {copied ? "لینک کپی شد" : "اشتراک‌گذاری دعوت"}
          </button>

          <p className="ivt-card__note">
            این صفحه دعوت است، نه بلیت. بلیت پذیرش جداگانه و فقط برای شرکت‌کنندهٔ
            تأییدشده صادر می‌شود.
          </p>
        </div>
      </article>
    </div>
  );
}

function LockIcon() {
  return (
    <svg width="40" height="48" viewBox="0 0 40 48" fill="none" aria-hidden="true">
      <rect x="6" y="20" width="28" height="22" rx="5" fill="currentColor" opacity="0.9" />
      <path
        d="M13 20v-6a7 7 0 0 1 14 0v6"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="20" cy="30" r="3" fill="#f6f0e6" />
      <rect x="18.5" y="31" width="3" height="5" rx="1.5" fill="#f6f0e6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function formatRange(startAt: number | null, endAt: number | null): string | null {
  if (startAt === null) return null;
  const start = formatDateTime(startAt);
  if (endAt === null) return start;
  const sameDay = new Date(startAt).toDateString() === new Date(endAt).toDateString();
  if (sameDay) return `${start} تا ${formatTime(endAt)}`;
  return `${start} تا ${formatDateTime(endAt)}`;
}

// Native Intl with the Persian calendar (Jalali) — no core import, so the
// browser bundle never pulls in node:crypto. Digits are Persian by default.
const faDate = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  year: "numeric",
  month: "long",
  day: "numeric",
});
const faTime = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatDateTime(ms: number): string {
  return `${faDate.format(ms)} · ${faTime.format(ms)}`;
}

function formatTime(ms: number): string {
  return `ساعت ${faTime.format(ms)}`;
}
