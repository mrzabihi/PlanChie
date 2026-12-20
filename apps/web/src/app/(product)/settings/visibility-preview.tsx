"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * PR07 — «نمایش برای دیگران».
 *
 * Renders EXACTLY the payload returned by /api/profile/preview, which runs the
 * same server-side visibility gate as every visitor-facing read path. A field
 * the owner marked `private` arrives as `null` and is shown as «خصوصی» — the
 * preview never re-derives visibility in the browser.
 */

interface Preview {
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
  bio: string | null;
  city: string | null;
  province: string | null;
  birthDate: string | null;
  activities: Array<{ id: string; title: string }> | null;
  memories: Array<{ id: string; title: string; body: string; publishedAt: string }>;
  friends: { available: boolean; note: string };
}

const HIDDEN = "خصوصی؛ برای دیگران نمایش داده نمی‌شود";

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="settings__row">
      <div>
        <strong>{label}</strong>
        <p className="settings__row-sub">{value ?? HIDDEN}</p>
      </div>
    </div>
  );
}

export function VisibilityPreview() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/profile/preview", { cache: "no-store" });
      if (!res.ok) throw new Error("load");
      const d = (await res.json()) as { preview: Preview };
      setPreview(d.preview);
    } catch {
      setError("بارگذاری نمای عمومی ناموفق بود");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !preview) {
    return (
      <p className="hint hint--error" role="alert">
        {error}
      </p>
    );
  }
  if (!preview) {
    return <p className="hint">در حال بارگذاری نمای عمومی…</p>;
  }

  const name = preview.displayName ?? HIDDEN;
  const handle = preview.handle ? `@${preview.handle}` : HIDDEN;
  const city = preview.city ?? HIDDEN;
  const birthDate = preview.birthDate ?? HIDDEN;
  const bio = preview.bio ?? HIDDEN;
  const activities = preview.activities
    ? preview.activities.length > 0
      ? preview.activities.map((a) => a.title).join("، ")
      : "هنوز پلن عمومی ثبت نشده"
    : HIDDEN;

  return (
    <div className="settings__channels">
      <p className="settings__hint">
        این همان چیزی است که یک بازدیدکنندهٔ مجاز می‌بیند؛ فیلد خصوصی حتی در پاسخ API هم نمی‌آید
      </p>
      <Row label="نام نمایشی" value={name === HIDDEN ? null : name} />
      <Row label="نام کاربری" value={preview.handle ? handle : null} />
      <Row label="تصویر پروفایل" value={preview.avatarUrl ? "نمایش داده می‌شود" : null} />
      <Row label="معرفی کوتاه" value={bio === HIDDEN ? null : bio} />
      <Row label="شهر" value={city === HIDDEN ? null : city} />
      <Row label="تاریخ تولد" value={birthDate === HIDDEN ? null : birthDate} />
      <Row label="فعالیت‌ها" value={activities === HIDDEN ? null : activities} />
      <Row
        label="خاطره‌های عمومی"
        value={
          preview.memories.length > 0
            ? preview.memories.map((m) => m.title).join("، ")
            : "خاطرهٔ عمومی منتشرشده‌ای نیست"
        }
      />
      <Row label="دوستان" value={preview.friends.available ? null : preview.friends.note} />
      <button type="button" className="btn btn--soft btn--sm" onClick={() => void load()} disabled={loading}>
        {loading ? "در حال به‌روزرسانی…" : "به‌روزرسانی نما"}
      </button>
      {error ? (
        <p className="hint hint--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
