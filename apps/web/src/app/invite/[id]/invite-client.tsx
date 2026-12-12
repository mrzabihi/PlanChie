"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { toDataURL } from "qrcode";
import type { AuthorizedInvite, InviteShell } from "@planchie/core";

/**
 * Invitation card (JTBD J2). Two states:
 *   • locked — the public shell only (logo, blur placeholder, lock, teaser).
 *     No plan title/cover/time/location ever renders here.
 *   • unlocked — full details after a server-verified unlock (grant cookie).
 *
 * The QR encodes ONLY the invite URL (no password/token/address). Share uses
 * Web Share when available, otherwise copies the link.
 */

interface Props {
  id: string;
  shell: InviteShell;
  inviteUrl: string;
  initialInvite: AuthorizedInvite | null;
}

export default function InviteClient({ id, shell, inviteUrl, initialInvite }: Props) {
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
    return <InviteCard invite={invite} inviteUrl={inviteUrl} />;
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
          <Image src="/brand/logo-mark-night.png" alt="" width={34} height={56} className="brand__mark brand__mark--night" />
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

function InviteCard({ invite, inviteUrl }: { invite: AuthorizedInvite; inviteUrl: string }) {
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

  return (
    <div className="ivt-shell">
      <article className="ivt-card ivt-card--open">
        {invite.coverUrl ? (
          <div className="ivt-card__cover">
            <img src={invite.coverUrl} alt="" className="ivt-card__cover-img" />
          </div>
        ) : (
          <div className="ivt-card__cover ivt-card__cover--fallback" aria-hidden="true">
            <Image src="/brand/logo-mark.png" alt="" width={40} height={66} />
            <Image src="/brand/logo-mark-night.png" alt="" width={40} height={66} className="brand__mark brand__mark--night" />
          </div>
        )}

        <div className="ivt-card__body">
          <h1 className="ivt-card__title ivt-card__title--open">{invite.title}</h1>

          {when && <p className="ivt-card__when">{when}</p>}
          {invite.locationSummary && <p className="ivt-card__where">{invite.locationSummary}</p>}

          <Qr value={inviteUrl} />

          <div className="ivt-card__actions">
            <button type="button" className="btn" onClick={share}>
              {copied ? "لینک کپی شد" : "اشتراک دعوت"}
            </button>
          </div>
          <p className="ivt-card__note">اسکن این دعوت فقط مسیر ورود است؛ عضویت یا پرداخت نیست.</p>
        </div>
      </article>
    </div>
  );
}

function Qr({ value }: { value: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    toDataURL(value, {
      margin: 4,
      width: 512,
      errorCorrectionLevel: "M",
      color: { dark: "#1a1a1a", light: "#ffffff" },
    })
      .then((u) => {
        if (alive) setUrl(u);
      })
      .catch(() => {
        /* QR lib failure must not break the card */
      });
    return () => {
      alive = false;
    };
  }, [value]);

  if (!url) {
    return <div className="ivt-qr ivt-qr--loading" aria-label="در حال ساخت QR" />;
  }
  return <img src={url} alt="QR دعوت" className="ivt-qr" />;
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
