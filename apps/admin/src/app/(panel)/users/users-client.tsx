"use client";

import { useState } from "react";
import { Badge, roleBadge } from "@/components/ui/badge";
import { RenameDialog } from "./rename-dialog";

export interface AdminUserRow {
  id: string;
  role: "user" | "curator" | "admin";
  status: "active" | "suspended" | "deleted";
  displayName: string | null;
  handle: string | null;
  hasPhone: boolean;
  hasEmail: boolean;
  reviewWorlds: string[] | null;
  createdAt: number;
}

export function UsersClient({
  rows,
  canRename,
  canSuspend,
}: {
  rows: AdminUserRow[];
  canRename: boolean;
  canSuspend: boolean;
}) {
  const [renaming, setRenaming] = useState<AdminUserRow | null>(null);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [suspendNotice, setSuspendNotice] = useState<string | null>(null);

  async function requestSuspend(u: AdminUserRow) {
    const mode = u.status === "suspended" ? "reactivate" : "suspend";
    const reason = window.prompt(
      mode === "suspend" ? "دلیل تعلیق این کاربر را بنویس" : "دلیل فعال‌سازی مجدد را بنویس",
    );
    if (!reason || reason.trim().length < 3) return;
    try {
      const res = await fetch("/api/users/suspend", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: u.id, action: mode, reason: reason.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { message_fa?: string };
      if (!res.ok) {
        setSuspendNotice(data.message_fa ?? "ثبت درخواست ناموفق بود");
        return;
      }
      setSuspendNotice("درخواست ثبت شد و در انتظار تأیید مدیر دیگر است");
    } catch {
      setSuspendNotice("ارتباط با سرور برقرار نشد");
    }
  }

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>نام نمایشی</th>
              <th>نام کاربری</th>
              <th>نقش</th>
              <th>وضعیت</th>
              <th>شناسه‌ها</th>
              <th>تاریخ عضویت</th>
              {canRename || canSuspend ? <th aria-label="عملیات" /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const role = roleBadge(u.role);
              const handle = handles[u.id] ?? u.handle;
              return (
                <tr key={u.id}>
                  <td>{u.displayName ?? <span className="muted">—</span>}</td>
                  <td dir="ltr" className="num">
                    {handle ?? <span className="muted">—</span>}
                  </td>
                  <td>
                    <Badge tone={role.tone}>{role.label}</Badge>
                  </td>
                  <td>
                    <Badge
                      tone={u.status === "active" ? "ok" : u.status === "suspended" ? "warn" : "danger"}
                    >
                      {u.status === "active" ? "فعال" : u.status === "suspended" ? "تعلیق‌شده" : "حذف‌شده"}
                    </Badge>
                  </td>
                  <td>
                    <span className="muted">
                      {[u.hasPhone && "تلفن", u.hasEmail && "ایمیل"].filter(Boolean).join(" · ") || "—"}
                    </span>
                  </td>
                  <td className="num">
                    {new Date(u.createdAt).toLocaleDateString("fa-IR", {
                      calendar: "persian",
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                  {canRename || canSuspend ? (
                    <td>
                      <div className="row-actions">
                        {canRename ? (
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => setRenaming(u)}
                          >
                            تغییر نام
                          </button>
                        ) : null}
                        {canSuspend && u.status !== "deleted" ? (
                          <button
                            type="button"
                            className={`btn btn--sm ${u.status === "suspended" ? "btn--secondary" : "btn--danger"}`}
                            onClick={() => requestSuspend(u)}
                          >
                            {u.status === "suspended" ? "فعال‌سازی" : "تعلیق"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {suspendNotice ? (
        <p className="muted" role="status" style={{ marginTop: "0.75rem" }}>
          {suspendNotice}
        </p>
      ) : null}

      {renaming ? (
        <RenameDialog
          userId={renaming.id}
          currentHandle={handles[renaming.id] ?? renaming.handle}
          onClose={() => setRenaming(null)}
          onDone={(after) => {
            setHandles((prev) => ({ ...prev, [renaming.id]: after }));
            setRenaming(null);
          }}
        />
      ) : null}
    </>
  );
}
