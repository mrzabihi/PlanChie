"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { purgeDeviceTraces } from "@/lib/auth/device-traces";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    // ST07 — clear any on-device traces so the next account on a shared device
    // never inherits the previous account's preferences.
    purgeDeviceTraces();
    router.push("/home");
    router.refresh();
  }

  return (
    <button className="btn btn--ghost" onClick={logout} disabled={busy}>
      {busy ? "در حال خروج…" : "خروج"}
    </button>
  );
}
