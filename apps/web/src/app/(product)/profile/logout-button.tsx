"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { performLogout } from "@/lib/auth/logout-client";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    // SE04 — one logout path: revoke session, bump epoch, purge traces,
    // clear private SW caches, broadcast logout.
    await performLogout();
    router.push("/home");
    router.refresh();
  }

  return (
    <button className="btn btn--ghost" onClick={logout} disabled={busy}>
      {busy ? "در حال خروج…" : "خروج"}
    </button>
  );
}
