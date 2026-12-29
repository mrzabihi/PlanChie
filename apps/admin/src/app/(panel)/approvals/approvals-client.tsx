"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";
import type { ApprovalView } from "@planchie/core/admin";

/**
 * Maker-checker approvals UI (Phase 2).
 *
 * The queue shows pending requests; a checker who is NOT the maker can approve
 * or reject. The server re-checks every guard (distinct admin, permission,
 * expiry) — this UI only reflects the outcome. No dead buttons: every action
 * calls a real endpoint and surfaces the real result.
 */

const STATUS_LABELS: Record<ApprovalView["status"], string> = {
  pending: "در انتظار تأیید",
  approved: "تأییدشده",
  rejected: "ردشده",
  expired: "منقضی",
};

const STATUS_TONE: Record<ApprovalView["status"], "warn" | "ok" | "danger" | "neutral"> = {
  pending: "warn",
  approved: "ok",
  rejected: "danger",
  expired: "neutral",
};

const ACTION_LABELS: Record<string, string> = {
  "order.refund": "بازپرداخت سفارش",
  "finance.refund": "بازپرداخت مالی",
  "finance.settle": "تسویه مالی",
  "user.suspend": "تعلیق کاربر",
  "account.role.assign": "تغییر نقش حساب",
  "flag.write": "تغییر فیچر فلگ",
};

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString("fa-IR", {
    calendar: "persian",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ApprovalsClient({
  initialRows,
  currentAdminId,
  loadError,
}: {
  initialRows: ApprovalView[];
  currentAdminId: string;
  loadError: string | null;
}) {
  const [rows, setRows] = useState<ApprovalView[]>(initialRows);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function decide(id: string, decision: "approve" | "reject", noteText?: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, note: noteText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        approval?: ApprovalView;
        message_fa?: string;
      };
      if (!res.ok || !data.ok || !data.approval) {
        setError(data.message_fa ?? "عملیات ناموفق بود");
        return;
      }
      const updated = data.approval;
      setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setNoteFor(null);
      setNote("");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setBusyId(null);
    }
  }

  if (loadError) {
    return <Notice tone="warn">{loadError}</Notice>;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title="درخواست تأییدی ثبت نشده"
        description="وقتی یک مدیر عملیات حساسی را درخواست کند، اینجا برای تأیید مدیر دوم نمایش داده می‌شود"
      />
    );
  }

  const pending = rows.filter((r) => r.status === "pending");
  const decided = rows.filter((r) => r.status !== "pending");

  return (
    <div className="stack">
      {error && <Notice tone="danger">{error}</Notice>}

      <section>
        <div className="panel__head">
          <h2>در انتظار تأیید</h2>
        </div>
        {pending.length === 0 ? (
          <p className="muted">درخواست در انتظاری وجود ندارد.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>عملیات</th>
                  <th>موجودیت</th>
                  <th>دلیل</th>
                  <th>درخواست‌دهنده</th>
                  <th>مهلت</th>
                  <th>اقدام</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((r) => {
                  const isMaker = r.makerAdminId === currentAdminId;
                  return (
                    <tr key={r.id}>
                      <td>{ACTION_LABELS[r.action] ?? r.action}</td>
                      <td>
                        {r.entityType}
                        {r.entityId ? ` · ${r.entityId.slice(0, 8)}` : ""}
                      </td>
                      <td className="muted">{r.reason}</td>
                      <td className="num">{r.makerAdminId.slice(0, 8)}</td>
                      <td className="num">{formatDate(r.expiresAt)}</td>
                      <td>
                        {isMaker ? (
                          <span className="muted">درخواست خودت — نیاز به مدیر دیگر</span>
                        ) : noteFor === r.id ? (
                          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                            <input
                              type="text"
                              className="input"
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              placeholder="دلیل رد"
                              aria-label="دلیل رد"
                            />
                            <button
                              type="button"
                              className="btn btn--danger btn--sm"
                              disabled={busyId === r.id || note.trim().length === 0}
                              onClick={() => decide(r.id, "reject", note)}
                            >
                              ثبت رد
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() => {
                                setNoteFor(null);
                                setNote("");
                              }}
                            >
                              انصراف
                            </button>
                          </div>
                        ) : (
                          <div className="row" style={{ gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn--sm"
                              disabled={busyId === r.id}
                              onClick={() => decide(r.id, "approve")}
                            >
                              تأیید
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              disabled={busyId === r.id}
                              onClick={() => {
                                setNoteFor(r.id);
                                setNote("");
                              }}
                            >
                              رد
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {decided.length > 0 && (
        <section>
          <div className="panel__head">
            <h2>تاریخچه</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>عملیات</th>
                  <th>وضعیت</th>
                  <th>تأییدکننده</th>
                  <th>یادداشت</th>
                  <th>زمان تصمیم</th>
                </tr>
              </thead>
              <tbody>
                {decided.map((r) => (
                  <tr key={r.id}>
                    <td>{ACTION_LABELS[r.action] ?? r.action}</td>
                    <td>
                      <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABELS[r.status]}</Badge>
                    </td>
                    <td className="num">{r.checkerAdminId?.slice(0, 8) ?? "—"}</td>
                    <td className="muted">{r.checkerNote ?? "—"}</td>
                    <td className="num">{r.decidedAt ? formatDate(r.decidedAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
