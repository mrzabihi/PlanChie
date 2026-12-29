"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminPlanRow } from "./plans-list";

/**
 * Trash dialog (directive §5/§6): soft-deleted plans with restore + purge.
 *
 * Restore brings the plan back as a draft (publication is never auto-restored).
 * Purge is only offered for dependency-free sample data and requires typing the
 * exact title — the server re-checks the separate `admin.plan.purge` permission.
 */
export function TrashDialog({
  canPurge,
  onClose,
}: {
  canPurge: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<AdminPlanRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [purgeId, setPurgeId] = useState<string | null>(null);
  const [confirmTitle, setConfirmTitle] = useState("");

  async function load() {
    try {
      const res = await fetch("/api/plans/commands?view=trash");
      const data = (await res.json().catch(() => ({}))) as {
        rows?: AdminPlanRow[];
        message_fa?: string;
      };
      if (!res.ok || !data.rows) {
        setError(data.message_fa ?? "خواندن سطل زباله ناموفق بود");
        return;
      }
      setRows(data.rows);
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function command(action: "restore" | "purge", id: string, title?: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch("/api/plans/commands", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, id, confirmTitle: title }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message_fa?: string };
      if (!res.ok || !data.ok) {
        setError(data.message_fa ?? "عملیات ناموفق بود");
        return;
      }
      setPurgeId(null);
      setConfirmTitle("");
      await load();
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label="سطل زباله">
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">سطل زباله</h2>
        <p className="muted">
          پلن‌های حذف‌شده اینجا می‌مانند. بازیابی، پلن را به‌صورت پیش‌نویس برمی‌گرداند و انتشار
          خودکار نیست.
        </p>

        {rows === null ? (
          <p className="muted">در حال بارگذاری…</p>
        ) : rows.length === 0 ? (
          <p className="muted">سطل زباله خالی است.</p>
        ) : (
          <div className="import-preview">
            {rows.map((r) => (
              <div key={r.id} className="import-preview__row">
                <span>
                  {r.title}
                  {r.demo ? <span className="source-badge"> نمونه</span> : null}
                </span>
                <span style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    disabled={busyId === r.id}
                    onClick={() => command("restore", r.id)}
                  >
                    بازیابی
                  </button>
                  {canPurge ? (
                    <button
                      type="button"
                      className="btn btn--sm btn--danger"
                      disabled={busyId === r.id}
                      onClick={() => {
                        setPurgeId(r.id);
                        setConfirmTitle("");
                      }}
                    >
                      حذف قطعی
                    </button>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        )}

        {purgeId ? (
          <div className="notice notice--warn" style={{ marginTop: 12 }}>
            <p>
              حذف قطعی برگشت‌پذیر نیست. برای تأیید، عنوان پلن را دقیقاً وارد کن:
            </p>
            <input
              className="input"
              value={confirmTitle}
              onChange={(e) => setConfirmTitle(e.target.value)}
              placeholder={rows?.find((r) => r.id === purgeId)?.title ?? ""}
            />
            <div className="dialog__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setPurgeId(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="btn btn--danger-strong"
                disabled={busyId === purgeId}
                onClick={() => command("purge", purgeId, confirmTitle)}
              >
                حذف قطعی
              </button>
            </div>
          </div>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
