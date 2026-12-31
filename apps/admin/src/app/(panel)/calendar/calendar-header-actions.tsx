"use client";

import { useState } from "react";
import { CreateSessionDialog } from "./create-session-dialog";

/**
 * Calendar page header action (directive §5): «+ جلسهٔ جدید». Rendered in the
 * page header and again in the empty state so the first-run path is one click
 * away.
 */
export function CalendarHeaderActions({
  canManage,
  variant = "header",
}: {
  canManage: boolean;
  variant?: "header" | "empty";
}) {
  const [open, setOpen] = useState(false);

  if (!canManage) return null;

  return (
    <>
      <button
        type="button"
        className={variant === "empty" ? "btn" : "btn btn--sm"}
        onClick={() => setOpen(true)}
      >
        {variant === "empty" ? "زمان‌بندی اولین جلسه" : "+ جلسهٔ جدید"}
      </button>
      {open ? (
        <CreateSessionDialog onClose={() => setOpen(false)} onDone={() => setOpen(false)} />
      ) : null}
    </>
  );
}
