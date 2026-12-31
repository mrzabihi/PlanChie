"use client";

import { useState } from "react";
import { CreateInviteDialog } from "./create-invite-dialog";

/**
 * Invitations page header action (directive §5): «+ دعوت‌نامه جدید». Rendered
 * in the page header and again in the empty state so the first-run path is one
 * click away.
 */
export function InvitationsHeaderActions({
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
        {variant === "empty" ? "ساخت اولین دعوت‌نامه" : "+ دعوت‌نامه جدید"}
      </button>
      {open ? (
        <CreateInviteDialog onClose={() => setOpen(false)} onDone={() => setOpen(false)} />
      ) : null}
    </>
  );
}
