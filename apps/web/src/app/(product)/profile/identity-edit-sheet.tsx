"use client";

import { useEffect, useRef, useState } from "react";
import { IdentityForm, type IdentityFormInitial } from "./identity-form";

/**
 * Identity edit sheet — the form lives inside a bottom sheet (mobile) / dialog
 * (desktop) that opens from the summary card's «ویرایش» button. On a successful
 * save the sheet closes automatically and the summary card reflects the new
 * values (the server action revalidates /profile).
 *
 * The sheet is a real dialog: focus moves in on open, Escape closes it, and the
 * body scroll is locked while open. It is only mounted when opened, so the
 * heavy form is never in the initial payload.
 */
export function IdentityEditSheet({
  initial,
  openSignal,
  onClose,
}: {
  initial: IdentityFormInitial;
  /** Increment to open the sheet (lets the summary card trigger it). */
  openSignal: number;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openSignal > 0) setOpen(true);
  }, [openSignal]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close() {
    setOpen(false);
    onClose();
  }

  if (!open) return null;

  return (
    <div className="pf-sheet" role="presentation" onClick={close}>
      <div
        ref={panelRef}
        className="pf-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pf-sheet-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pf-sheet__head">
          <h2 id="pf-sheet-title">ویرایش اطلاعات هویتی</h2>
          <button type="button" className="pf-sheet__close" aria-label="بستن" onClick={close}>
            ×
          </button>
        </div>
        <div className="pf-sheet__body">
          <IdentityForm initial={initial} onSaved={close} />
        </div>
      </div>
    </div>
  );
}
