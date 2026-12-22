"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/**
 * PS07 — «یک یادگاری را امن به اشتراک بگذارم».
 *
 * Per-experience share controls: choose which allowlisted fields the card may
 * show, preview the redacted card, create a link (the raw token is shown ONCE),
 * and revoke an existing link. The card is built server-side from an explicit
 * allowlist — never invite data, birth date, QR, exact address, phone, email,
 * or national id.
 */

export interface ShareableExperience {
  planId: string;
  title: string;
}

export interface ExistingShare {
  id: string;
  planId: string;
  card: Record<string, string | undefined>;
  revokedAt: string | null;
  createdAt: string;
}

const FIELDS: { key: string; label: string }[] = [
  { key: "title", label: "عنوان" },
  { key: "world", label: "موضوع" },
  { key: "date", label: "تاریخ" },
  { key: "city", label: "شهر" },
  { key: "venue", label: "مکان" },
  { key: "stamp", label: "مُهر" },
  { key: "displayName", label: "نام من" },
];

const DEFAULT_FIELDS = ["title", "world", "date", "stamp"];

export function ShareManager({
  experiences,
  initialShares,
}: {
  experiences: ShareableExperience[];
  initialShares: ExistingShare[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [shares, setShares] = useState<ExistingShare[]>(initialShares);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [preview, setPreview] = useState<Record<string, Record<string, string>>>({});
  const [links, setLinks] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const fieldsFor = (planId: string): string[] => selected[planId] ?? DEFAULT_FIELDS;

  const toggleField = (planId: string, key: string) => {
    const current = fieldsFor(planId);
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    setSelected((s) => ({ ...s, [planId]: next }));
  };

  const runPreview = async (planId: string) => {
    setBusy(`preview:${planId}`);
    setMessage(null);
    try {
      const res = await fetch("/api/passport/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, allowlist: fieldsFor(planId), dryRun: true }),
      });
      const data = (await res.json()) as { preview?: { card: Record<string, string> } };
      if (res.ok && data.preview) {
        setPreview((p) => ({ ...p, [planId]: data.preview!.card }));
      } else {
        setMessage("پیش‌نمایش با خطا روبه‌رو شد؛ دوباره تلاش کن");
      }
    } catch {
      setMessage("پیش‌نمایش با خطا روبه‌رو شد؛ دوباره تلاش کن");
    } finally {
      setBusy(null);
    }
  };

  const createLink = async (planId: string) => {
    setBusy(`create:${planId}`);
    setMessage(null);
    try {
      const res = await fetch("/api/passport/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, allowlist: fieldsFor(planId) }),
      });
      const data = (await res.json()) as {
        share?: ExistingShare;
        path?: string;
        message_fa?: string;
      };
      if (res.ok && data.share && data.path) {
        setShares((s) => [data.share!, ...s]);
        setLinks((l) => ({ ...l, [planId]: data.path! }));
        setMessage("لینک ساخته شد؛ همین حالا کپی‌اش کن، دوباره نمایش داده نمی‌شود");
        startTransition(() => router.refresh());
      } else {
        setMessage(data.message_fa ?? "ساختن لینک با خطا روبه‌رو شد؛ دوباره تلاش کن");
      }
    } catch {
      setMessage("ساختن لینک با خطا روبه‌رو شد؛ دوباره تلاش کن");
    } finally {
      setBusy(null);
    }
  };

  const revoke = async (shareId: string) => {
    setBusy(`revoke:${shareId}`);
    setMessage(null);
    try {
      const res = await fetch("/api/passport/shares", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareId }),
      });
      const data = (await res.json()) as { share?: ExistingShare; message_fa?: string };
      if (res.ok && data.share) {
        setShares((s) => s.map((x) => (x.id === shareId ? data.share! : x)));
        setMessage("لینک باطل شد؛ دیگر باز نمی‌شود");
        startTransition(() => router.refresh());
      } else {
        setMessage(data.message_fa ?? "ابطال لینک با خطا روبه‌رو شد؛ دوباره تلاش کن");
      }
    } catch {
      setMessage("ابطال لینک با خطا روبه‌رو شد؛ دوباره تلاش کن");
    } finally {
      setBusy(null);
    }
  };

  if (experiences.length === 0) return null;

  return (
    <section className="passport-share" aria-labelledby="passport-share-title">
      <h2 id="passport-share-title" className="passport-share__title">
        اشتراک امن یادگاری
      </h2>
      <p className="passport-share__lead">
        فقط فیلدهایی که انتخاب می‌کنی در کارت دیده می‌شوند. اطلاعات حساس مثل دعوت، تولد، QR و
        نشانی دقیق هرگز در کارت نمی‌آیند.
      </p>

      {message ? (
        <p className="passport-share__message" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      <ul className="passport-share__list">
        {experiences.map((exp) => {
          const active = shares.filter((s) => s.planId === exp.planId && !s.revokedAt);
          const card = preview[exp.planId];
          const link = links[exp.planId];
          return (
            <li key={exp.planId} className="passport-share__item">
              <div className="passport-share__head">
                <span className="passport-share__name">{exp.title}</span>
              </div>

              <fieldset className="passport-share__fields">
                <legend>فیلدهای کارت</legend>
                {FIELDS.map((f) => (
                  <label key={f.key} className="passport-share__check">
                    <input
                      type="checkbox"
                      checked={fieldsFor(exp.planId).includes(f.key)}
                      onChange={() => toggleField(exp.planId, f.key)}
                      disabled={isPending || busy !== null}
                    />
                    <span>{f.label}</span>
                  </label>
                ))}
              </fieldset>

              <div className="passport-share__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => runPreview(exp.planId)}
                  disabled={busy !== null}
                >
                  پیش‌نمایش کارت
                </button>
                <button
                  type="button"
                  className="btn btn--soft btn--sm"
                  onClick={() => createLink(exp.planId)}
                  disabled={busy !== null}
                >
                  ساختن لینک
                </button>
              </div>

              {card ? (
                <div className="passport-share__preview" aria-label="پیش‌نمایش کارت">
                  <span className="passport-share__preview-label">پیش‌نمایش</span>
                  <span>{card.title ?? "بدون عنوان"}</span>
                  <span className="passport-share__preview-meta">
                    {[card.world, card.date, card.city, card.venue, card.stamp]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              ) : null}

              {link ? (
                <p className="passport-share__link" dir="ltr">
                  {link}
                </p>
              ) : null}

              {active.length > 0 ? (
                <ul className="passport-share__active">
                  {active.map((s) => (
                    <li key={s.id} className="passport-share__active-item">
                      <span>لینک فعال</span>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => revoke(s.id)}
                        disabled={busy !== null}
                      >
                        ابطال لینک
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
