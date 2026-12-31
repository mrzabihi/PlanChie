"use client";

import { useState } from "react";
import { CreateUserDialog } from "./create-user-dialog";

/**
 * Users page header action (directive §5): «+ کاربر جدید». Rendered in the page
 * header and again in the empty state so the first-run path is one click away.
 */
export function UsersHeaderActions({
  canCreate,
  variant = "header",
}: {
  canCreate: boolean;
  variant?: "header" | "empty";
}) {
  const [open, setOpen] = useState(false);

  if (!canCreate) return null;

  return (
    <>
      <button
        type="button"
        className={variant === "empty" ? "btn" : "btn btn--sm"}
        onClick={() => setOpen(true)}
      >
        {variant === "empty" ? "ساخت اولین کاربر" : "+ کاربر جدید"}
      </button>
      {open ? (
        <CreateUserDialog onClose={() => setOpen(false)} onDone={() => setOpen(false)} />
      ) : null}
    </>
  );
}
