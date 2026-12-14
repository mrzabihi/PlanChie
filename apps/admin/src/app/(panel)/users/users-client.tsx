"use client";

import { useState } from "react";
import { Badge, roleBadge } from "@/components/ui/badge";
import { RenameDialog } from "./rename-dialog";

export interface AdminUserRow {
  id: string;
  role: "user" | "curator" | "admin";
  status: "active" | "deleted";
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
}: {
  rows: AdminUserRow[];
  canRename: boolean;
}) {
  const [renaming, setRenaming] = useState<AdminUserRow | null>(null);
  const [handles, setHandles] = useState<Record<string, string>>({});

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
              {canRename ? <th aria-label="عملیات" /> : null}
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
                    <Badge tone={u.status === "active" ? "ok" : "danger"}>
                      {u.status === "active" ? "فعال" : "حذف‌شده"}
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
                  {canRename ? (
                    <td>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={() => setRenaming(u)}
                      >
                        تغییر نام
                      </button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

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
