"use client";

import { useEffect, useState } from "react";
import { Badge, roleBadge } from "@/components/ui/badge";
import type { AdminUserRow } from "./users-client";

interface AuditRow {
  id: string;
  adminId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  approvalId: string | null;
  createdAt: string;
}

type Tab = "summary" | "history";

/**
 * User details drawer — one record without leaving the list.
 *
 * Tabs are lazy: the history tab fetches `/api/users/history?userId=…` only
 * when opened. The drawer never shows a phone hash or full email; it shows the
 * same masked identity the list shows.
 */
export function UserDetailsDrawer({
  user,
  onClose,
  onEdit,
  onSuspend,
  canRename,
  canSuspend,
}: {
  user: AdminUserRow;
  onClose: () => void;
  onEdit: () => void;
  onSuspend: () => void;
  canRename: boolean;
  canSuspend: boolean;
}) {
  const [tab, setTab] = useState<Tab>("summary");
  const [history, setHistory] = useState<AuditRow[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (tab !== "history" || history !== null) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/users/history?userId=${encodeURIComponent(user.id)}`);
        const data = (await res.json().catch(() => ({}))) as {
          rows?: AuditRow[];
          message_fa?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setHistoryError(data.message_fa ?? "خواندن تاریخچه ناموفق بود");
          setHistory([]);
          return;
        }
        setHistory(data.rows ?? []);
      } catch {
        if (!cancelled) {
          setHistoryError("ارتباط با سرور برقرار نشد");
          setHistory([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, history, user.id]);

  const role = roleBadge(user.role);
  const name = user.displayName?.trim() || "بدون نام";

  async function copyId() {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable — the id is still selectable */
    }
  }

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`جزئیات ${name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer">
        <div className="drawer__head">
          <div>
            <h2 className="drawer__title">{name}</h2>
            <p className="drawer__sub" dir="ltr">
              {user.handle ?? "—"}
            </p>
          </div>
          <button type="button" className="btn btn--sm btn--ghost" onClick={onClose}>
            بستن
          </button>
        </div>

        <div className="drawer__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "summary"}
            className="drawer__tab"
            onClick={() => setTab("summary")}
          >
            خلاصه
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            className="drawer__tab"
            onClick={() => setTab("history")}
          >
            تاریخچهٔ ادمین
          </button>
        </div>

        <div className="drawer__body">
          {tab === "summary" ? (
            <dl className="dl">
              <dt>شناسه</dt>
              <dd>
                <button type="button" className="copy-id" onClick={() => void copyId()}>
                  {user.id}
                  <span aria-hidden="true">{copied ? "✓" : "⧉"}</span>
                </button>
              </dd>
              <dt>نام نمایشی</dt>
              <dd>{user.displayName?.trim() || <span className="muted">بدون نام</span>}</dd>
              <dt>نام کاربری</dt>
              <dd dir="ltr">{user.handle ?? <span className="muted">—</span>}</dd>
              <dt>نقش</dt>
              <dd>
                <Badge tone={role.tone}>{role.label}</Badge>
              </dd>
              <dt>وضعیت</dt>
              <dd>
                <Badge
                  tone={user.status === "active" ? "ok" : user.status === "suspended" ? "warn" : "danger"}
                >
                  {user.status === "active" ? "فعال" : user.status === "suspended" ? "تعلیق‌شده" : "حذف‌شده"}
                </Badge>
              </dd>
              <dt>شناسه‌های تأییدشده</dt>
              <dd>
                {[user.hasPhone && "تلفن", user.hasEmail && "ایمیل"].filter(Boolean).join(" · ") || (
                  <span className="muted">—</span>
                )}
              </dd>
              <dt>تاریخ عضویت</dt>
              <dd className="num">
                {new Date(user.createdAt).toLocaleDateString("fa-IR", {
                  calendar: "persian",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </dd>
            </dl>
          ) : (
            <div>
              {history === null ? (
                <p className="muted">در حال خواندن تاریخچه…</p>
              ) : historyError ? (
                <p className="form-error" role="alert">
                  {historyError}
                </p>
              ) : history.length === 0 ? (
                <p className="muted">هنوز اقدام مدیریتی برای این حساب ثبت نشده است</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
                  {history.map((h) => (
                    <li key={h.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <strong dir="ltr">{h.action}</strong>
                        <span className="muted num">
                          {new Date(h.createdAt).toLocaleString("fa-IR", {
                            calendar: "persian",
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      {h.reason ? <p style={{ margin: "4px 0 0" }}>{h.reason}</p> : null}
                      {h.before || h.after ? (
                        <p className="muted" style={{ margin: "4px 0 0", fontSize: "var(--text-xs)" }}>
                          {h.before ? `قبل: ${JSON.stringify(h.before)}` : ""}{" "}
                          {h.after ? `بعد: ${JSON.stringify(h.after)}` : ""}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="drawer__foot">
          {canRename ? (
            <button type="button" className="btn btn--sm btn--ghost" onClick={onEdit}>
              ویرایش نام کاربری
            </button>
          ) : null}
          {canSuspend && user.status !== "deleted" ? (
            <button
              type="button"
              className={`btn btn--sm ${user.status === "suspended" ? "btn--secondary" : "btn--danger"}`}
              onClick={onSuspend}
            >
              {user.status === "suspended" ? "رفع تعلیق" : "تعلیق"}
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
