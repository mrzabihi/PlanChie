"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * ST04 — active sessions panel.
 *
 * Lists the caller's own sessions from GET /api/sessions and lets them revoke
 * a suspicious one via DELETE /api/sessions/[id]. The current session is
 * marked and cannot be revoked here (logout is the explicit path). Every
 * action calls a real endpoint and surfaces the real result.
 */

interface SessionRow {
  id: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt: number | null;
  current: boolean;
}

function faDate(ms: number): string {
  return new Date(ms).toLocaleString("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SessionsPanel() {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/sessions");
      const data = await res.json();
      if (!res.ok) {
        setError(data.message_fa ?? data.code ?? "خطا در دریافت نشست‌ها");
        setRows([]);
      } else {
        setRows(data.sessions as SessionRow[]);
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد");
      setRows([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message_fa ?? data.code ?? "خطا در لغو نشست");
      } else {
        await load();
      }
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusyId(null);
    }
  }

  if (rows === null) {
    return <p className="settings__hint">در حال بارگذاری نشست‌ها…</p>;
  }

  const active = rows.filter((r) => r.revokedAt === null);

  return (
    <div className="settings__sessions">
      {error && (
        <p className="settings__msg is-error" role="alert">
          {error}
        </p>
      )}
      {active.length === 0 ? (
        <p className="settings__hint">نشست فعالی پیدا نشد</p>
      ) : (
        <ul className="settings__session-list">
          {active.map((s) => (
            <li key={s.id} className="settings__session">
              <div>
                <strong>
                  {s.current ? "این دستگاه (نشست فعلی)" : "دستگاه دیگر"}
                </strong>
                <p className="settings__row-sub">
                  آخرین فعالیت: {faDate(s.lastSeenAt)}
                </p>
              </div>
              {s.current ? (
                <span className="settings__session-tag">نشست فعلی</span>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={busyId === s.id}
                  onClick={() => void revoke(s.id)}
                >
                  {busyId === s.id ? "در حال لغو…" : "لغو نشست"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
