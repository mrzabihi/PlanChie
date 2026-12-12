"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Self-service account deletion (§7). Two-step: the first click arms the
 * confirmation, the second actually deletes. Deleting is permanent from the
 * user's point of view — after the call the session is gone and the user is
 * sent back to the landing page.
 */
export function DeleteAccountButton() {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirmDelete() {
    setBusy(true);
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setBusy(false);
      setArmed(false);
    }
  }

  if (!armed) {
    return (
      <button
        type="button"
        className="btn btn--danger btn--sm"
        onClick={() => setArmed(true)}
        disabled={busy}
      >
        حذف حساب
      </button>
    );
  }

  return (
    <span className="row" style={{ gap: "var(--space-2)", flexWrap: "wrap" }}>
      <span className="subtle">حساب و همه‌ی داده‌هایت برای همیشه حذف شود؟</span>
      <button
        type="button"
        className="btn btn--danger btn--sm"
        onClick={confirmDelete}
        disabled={busy}
      >
        {busy ? "در حال حذف…" : "بله، حذف کن"}
      </button>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => setArmed(false)}
        disabled={busy}
      >
        انصراف
      </button>
    </span>
  );
}
