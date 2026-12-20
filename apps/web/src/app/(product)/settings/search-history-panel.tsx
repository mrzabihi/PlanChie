"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * ST07 — search history controls.
 *
 * Shows the owner's own recorded searches (newest first) and lets them clear
 * the history. Clearing is a hard delete server-side, so cleared data can
 * never come back. History is only recorded while personalization consent is
 * on; this panel is honest about an empty history either way.
 */

interface HistoryEntry {
  id: string;
  query: string;
  createdAt: string;
}

export function SearchHistoryPanel() {
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/profile/search-history")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { history: HistoryEntry[] }) => {
        if (alive) setHistory(d.history);
      })
      .catch(() => {
        if (alive) setError("بارگذاری تاریخچهٔ جست‌وجو ناموفق بود");
      });
    return () => {
      alive = false;
    };
  }, []);

  const clear = useCallback(async () => {
    if (clearing) return;
    setClearing(true);
    setError(null);
    setCleared(false);
    try {
      const res = await fetch("/api/profile/search-history", { method: "DELETE" });
      if (!res.ok) throw new Error("clear");
      setHistory([]);
      setCleared(true);
    } catch {
      setError("پاک کردن تاریخچهٔ جست‌وجو ناموفق بود");
    } finally {
      setClearing(false);
    }
  }, [clearing]);

  if (error && !history) {
    return (
      <p className="hint hint--error" role="alert">
        {error}
      </p>
    );
  }
  if (!history) {
    return <p className="hint">در حال بارگذاری…</p>;
  }

  return (
    <div className="settings__channels">
      <div className="settings__row">
        <div>
          <strong>تاریخچهٔ جست‌وجو</strong>
          <p className="settings__row-sub">
            جست‌وجوهای اخیرت روی حسابت ذخیره می‌شود و فقط برای خودت دیده می‌شود؛ پاک کردن، داده را
            برای همیشه حذف می‌کند
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => void clear()}
          disabled={clearing || history.length === 0}
        >
          {clearing ? "در حال پاک کردن…" : "پاک کردن تاریخچه"}
        </button>
      </div>

      {history.length === 0 ? (
        <p className="hint">تاریخچهٔ جست‌وجویی ثبت نشده است</p>
      ) : (
        <ul className="settings__soon">
          {history.map((h) => (
            <li key={h.id}>
              <strong>{h.query}</strong>
            </li>
          ))}
        </ul>
      )}

      {cleared ? (
        <p className="hint" role="status" aria-live="polite">
          تاریخچه پاک شد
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
