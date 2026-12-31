"use client";

import { useState } from "react";
import { CreateGroupDialog } from "./create-group-dialog";

/**
 * Groups page header action (directive §5): «+ گروه جدید». Rendered in the page
 * header and again in the empty state so the first-run path is one click away.
 */
export function GroupsHeaderActions({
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
        {variant === "empty" ? "ساخت اولین گروه" : "+ گروه جدید"}
      </button>
      {open ? (
        <CreateGroupDialog onClose={() => setOpen(false)} onDone={() => setOpen(false)} />
      ) : null}
    </>
  );
}
