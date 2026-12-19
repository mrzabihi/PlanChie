"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Per-field profile visibility (ST02) — real controls backed by
 * /api/profile/visibility.
 *
 * Each field is either «عمومی» (visible to any signed-in viewer on search and
 * collaborator cards) or «خصوصی» (owner only). The server enforces the policy
 * on every read path; this panel only edits the stored policy. Every change
 * persists immediately and reverts on failure, so the control never lies about
 * the saved state.
 */

type Level = "public" | "private";

interface Visibility {
  name: Level;
  handle: Level;
  avatar: Level;
  bio: Level;
  city: Level;
  birthDate: Level;
  activities: Level;
}

type FieldKey = keyof Visibility;

const FIELDS: Array<{ key: FieldKey; label: string; hint: string }> = [
  { key: "name", label: "نام نمایشی", hint: "نام و نام خانوادگی که در جست‌وجوی افراد دیده می‌شود" },
  { key: "handle", label: "نام کاربری", hint: "شناسهٔ @username که با آن پیدا می‌شوی" },
  { key: "avatar", label: "تصویر پروفایل", hint: "عکس یا آواتار حسابت" },
  { key: "bio", label: "معرفی کوتاه", hint: "متن بیوگرافی پروفایل" },
  { key: "city", label: "شهر", hint: "شهری که در مشخصات ثبت کرده‌ای" },
  { key: "birthDate", label: "تاریخ تولد", hint: "فقط برای خودت نمایش داده می‌شود" },
  { key: "activities", label: "فعالیت‌ها", hint: "پلن‌ها و تجربه‌های ثبت‌شده‌ات" },
];

const LEVEL_LABEL: Record<Level, string> = {
  public: "عمومی",
  private: "خصوصی",
};

export function VisibilityPanel() {
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<FieldKey | null>(null);
  const [saved, setSaved] = useState<FieldKey | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/profile/visibility")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { visibility: Visibility }) => {
        if (alive) setVisibility(d.visibility);
      })
      .catch(() => {
        if (alive) setError("بارگذاری تنظیمات حریم خصوصی ناموفق بود");
      });
    return () => {
      alive = false;
    };
  }, []);

  const patch = useCallback(
    async (key: FieldKey, level: Level) => {
      if (!visibility || saving) return;
      const prev = visibility;
      setVisibility({ ...visibility, [key]: level });
      setSaving(key);
      setError(null);
      setSaved(null);
      try {
        const res = await fetch("/api/profile/visibility", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ [key]: level }),
        });
        if (!res.ok) throw new Error("save");
        const d = (await res.json()) as { visibility: Visibility };
        setVisibility(d.visibility);
        setSaved(key);
      } catch {
        setVisibility(prev); // revert
        setError("ذخیرهٔ تنظیمات حریم خصوصی ناموفق بود");
      } finally {
        setSaving(null);
      }
    },
    [visibility, saving],
  );

  if (error && !visibility) {
    return (
      <p className="hint hint--error" role="alert">
        {error}
      </p>
    );
  }
  if (!visibility) {
    return <p className="hint">در حال بارگذاری…</p>;
  }

  return (
    <div className="settings__channels">
      {FIELDS.map((f) => {
        const level = visibility[f.key];
        return (
          <div key={f.key} className="settings__row">
            <div>
              <strong>{f.label}</strong>
              <p className="settings__row-sub">{f.hint}</p>
            </div>
            <div
              className="settings__segmented"
              role="radiogroup"
              aria-label={`نمایش ${f.label}`}
            >
              {(["public", "private"] as const).map((opt) => {
                const checked = level === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    className={`settings__seg${checked ? " is-active" : ""}`}
                    disabled={saving === f.key}
                    onClick={() => {
                      if (!checked) void patch(f.key, opt);
                    }}
                  >
                    {LEVEL_LABEL[opt]}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {saved ? (
        <p className="hint" role="status" aria-live="polite">
          ذخیره شد
        </p>
      ) : null}
      {error ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
