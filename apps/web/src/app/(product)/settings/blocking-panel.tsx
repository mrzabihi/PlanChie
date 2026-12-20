"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * ST09 — blocked users and precise-location consent.
 *
 * Blocked list: shows the owner's blocked accounts (public identity only) and
 * lets them un-block one. Un-blocking is a hard delete of the block row and
 * never restores membership or friendship — those need fresh consent.
 *
 * Location consent: explicit opt-in, default off. The product never turns GPS
 * on automatically; the city is changed manually. This panel only edits the
 * stored consent flag.
 */

interface BlockedUser {
  userId: string;
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
  blockedAt: string;
}

const CONSENT_LABEL: Record<"on" | "off", string> = {
  on: "روشن",
  off: "خاموش",
};

export function BlockingPanel() {
  const [blocked, setBlocked] = useState<BlockedUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [unblocked, setUnblocked] = useState<string | null>(null);

  const [consent, setConsent] = useState<boolean | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentSaved, setConsentSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/profile/blocked")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { blocked: BlockedUser[] }) => {
        if (alive) setBlocked(d.blocked);
      })
      .catch(() => {
        if (alive) setError("بارگذاری فهرست مسدودها ناموفق بود");
      });
    fetch("/api/profile/location-consent")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { preciseLocationConsent: boolean }) => {
        if (alive) setConsent(d.preciseLocationConsent);
      })
      .catch(() => {
        if (alive) setConsentError("بارگذاری مجوز مکان ناموفق بود");
      });
    return () => {
      alive = false;
    };
  }, []);

  const unblock = useCallback(
    async (userId: string) => {
      if (busyId) return;
      setBusyId(userId);
      setError(null);
      setUnblocked(null);
      try {
        const res = await fetch("/api/profile/blocked", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userId }),
        });
        if (!res.ok) throw new Error("unblock");
        setBlocked((prev) => (prev ? prev.filter((b) => b.userId !== userId) : prev));
        setUnblocked(userId);
      } catch {
        setError("خارج کردن کاربر از مسدودی ناموفق بود");
      } finally {
        setBusyId(null);
      }
    },
    [busyId],
  );

  const patchConsent = useCallback(
    async (next: boolean) => {
      if (consent === null || consentSaving) return;
      const prev = consent;
      setConsent(next);
      setConsentSaving(true);
      setConsentError(null);
      setConsentSaved(false);
      try {
        const res = await fetch("/api/profile/location-consent", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ consent: next }),
        });
        if (!res.ok) throw new Error("save");
        const d = (await res.json()) as { preciseLocationConsent: boolean };
        setConsent(d.preciseLocationConsent);
        setConsentSaved(true);
      } catch {
        setConsent(prev); // revert
        setConsentError("ذخیرهٔ مجوز مکان ناموفق بود");
      } finally {
        setConsentSaving(false);
      }
    },
    [consent, consentSaving],
  );

  return (
    <div className="settings__channels">
      <div className="settings__row">
        <div>
          <strong>مجوز مکان دقیق</strong>
          <p className="settings__row-sub">
            به‌صورت پیش‌فرض خاموش است و GPS هرگز خودکار روشن نمی‌شود؛ شهر را دستی از مشخصات
            پروفایل عوض کن
          </p>
        </div>
        {consent === null ? (
          consentError ? (
            <p className="hint hint--error" role="alert">
              {consentError}
            </p>
          ) : (
            <p className="hint">در حال بارگذاری…</p>
          )
        ) : (
          <div className="settings__segmented" role="radiogroup" aria-label="مجوز مکان دقیق">
            {(["off", "on"] as const).map((opt) => {
              const value = opt === "on";
              const checked = consent === value;
              return (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  className={`settings__seg${checked ? " is-active" : ""}`}
                  disabled={consentSaving}
                  onClick={() => {
                    if (!checked) void patchConsent(value);
                  }}
                >
                  {CONSENT_LABEL[opt]}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {consentSaved ? (
        <p className="hint" role="status" aria-live="polite">
          ذخیره شد
        </p>
      ) : null}
      {consentError && consent !== null ? (
        <p className="hint hint--error" role="alert">
          {consentError}
        </p>
      ) : null}

      <div className="settings__row">
        <div>
          <strong>افراد مسدود</strong>
          <p className="settings__row-sub">
            فرد مسدود در جست‌وجوی افراد و انتخاب همکاران دیده نمی‌شود؛ خارج کردن از مسدودی
            عضویت یا دوستی را برنمی‌گرداند
          </p>
        </div>
      </div>

      {error && !blocked ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : !blocked ? (
        <p className="hint">در حال بارگذاری…</p>
      ) : blocked.length === 0 ? (
        <p className="hint">کسی را مسدود نکرده‌ای</p>
      ) : (
        <ul className="settings__soon">
          {blocked.map((b) => (
            <li key={b.userId}>
              <strong>
                {b.displayName || (b.handle ? `@${b.handle}` : "کاربر مسدود")}
              </strong>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => void unblock(b.userId)}
                disabled={busyId === b.userId}
              >
                {busyId === b.userId ? "در حال خارج کردن…" : "خارج کردن از مسدودی"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {unblocked ? (
        <p className="hint" role="status" aria-live="polite">
          کاربر از مسدودی خارج شد
        </p>
      ) : null}
      {error && blocked ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
