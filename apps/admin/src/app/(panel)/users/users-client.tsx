"use client";

import { useState } from "react";
import { Badge, roleBadge } from "@/components/ui/badge";
import { RenameDialog } from "./rename-dialog";
import { SuspendDialog } from "./suspend-dialog";
import { UserDetailsDrawer } from "./user-details-drawer";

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
  const [suspending, setSuspending] = useState<AdminUserRow | null>(null);
  const [viewing, setViewing] = useState<AdminUserRow | null>(null);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      {notice ? (
        <p className="notice" role="status" style={{ marginBottom: 12 }}>
          {notice}
        </p>
      ) : null}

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
              <th className="col-actions">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const role = roleBadge(u.role);
              const handle = handles[u.id] ?? u.handle;
              const name = u.displayName?.trim() || "بدون نام";
              return (
                <tr key={u.id}>
                  <td>
                    {u.displayName?.trim() ? (
                      u.displayName
                    ) : (
                      <span className="muted">بدون نام</span>
                    )}
                  </td>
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
                  <td className="col-actions">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={() => setViewing(u)}
                        aria-label={`جزئیات ${name}`}
                      >
                        جزئیات
                      </button>
                      {canRename ? (
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          onClick={() => setRenaming(u)}
                          aria-label={`ویرایش نام کاربری ${name}`}
                        >
                          ویرایش
                        </button>
                      ) : null}
                      {canSuspend && u.status !== "deleted" ? (
                        <button
                          type="button"
                          className={`btn btn--sm ${u.status === "suspended" ? "btn--secondary" : "btn--danger"}`}
                          onClick={() => setSuspending(u)}
                          aria-label={
                            u.status === "suspended" ? `رفع تعلیق ${name}` : `تعلیق ${name}`
                          }
                        >
                          {u.status === "suspended" ? "رفع تعلیق" : "تعلیق"}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {viewing ? (
        <UserDetailsDrawer
          user={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setRenaming(viewing);
            setViewing(null);
          }}
          onSuspend={() => {
            setSuspending(viewing);
            setViewing(null);
          }}
          canRename={canRename}
          canSuspend={canSuspend}
        />
      ) : null}

      {renaming ? (
        <RenameDialog
          userId={renaming.id}
          currentHandle={handles[renaming.id] ?? renaming.handle}
          onClose={() => setRenaming(null)}
          onDone={(after) => {
            setHandles((prev) => ({ ...prev, [renaming.id]: after }));
            setRenaming(null);
            setNotice("نام کاربری تغییر کرد");
          }}
        />
      ) : null}

      {suspending ? (
        <SuspendDialog
          user={suspending}
          onClose={() => setSuspending(null)}
          onDone={(message) => {
            setSuspending(null);
            setNotice(message);
          }}
        />
      ) : null}
    </>
  );
}
