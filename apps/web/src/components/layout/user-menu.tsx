"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconLayers, IconLogout, IconUser } from "@/components/ui/icons";
import { purgeDeviceTraces } from "@/lib/auth/device-traces";
import { resolveAvatar } from "@/lib/profile/avatar-display";

/**
 * Account menu in the app header. Keyboard-accessible (Escape closes and
 * returns focus, outside click closes), with real destinations only.
 *
 * PR05: the trigger shows the SAME avatar the profile card and passport show
 * (default illustration, initials token, or the owner's uploaded photo) — so
 * after a reload or a second sign-in every surface agrees.
 */
export function UserMenu({
  initial,
  avatarUrl = null,
  name = "",
}: {
  initial: string;
  avatarUrl?: string | null;
  name?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const avatar = resolveAvatar(avatarUrl, name || initial);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      // ST07 — clear on-device traces so the next account on a shared device
      // never inherits the previous account's preferences.
      purgeDeviceTraces();
      setOpen(false);
      router.push("/home");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClick);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className="user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="منوی حساب کاربری"
        onClick={() => setOpen((v) => !v)}
      >
        {avatar.kind === "image" ? (
          <span className="avatar avatar--sm avatar--img" aria-hidden="true">
            <img src={avatar.src} alt="" width={32} height={32} />
          </span>
        ) : avatar.kind === "initials" ? (
          <span
            className="avatar avatar--sm"
            aria-hidden="true"
            style={{ background: avatar.color, color: "#fff" }}
          >
            {avatar.letter}
          </span>
        ) : (
          <span className="avatar avatar--sm" aria-hidden="true">
            {avatar.letter}
          </span>
        )}
        <IconChevronDown size={16} className="user-menu__chevron" />
      </button>

      {open && (
        <div className="user-menu__panel" role="menu">
          <Link href="/profile" className="user-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            <IconUser size={18} />
            <span>پروفایل</span>
          </Link>
          <Link href="/plans" className="user-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            <IconLayers size={18} />
            <span>پلن‌های من</span>
          </Link>
          <div className="user-menu__sep" role="separator" />
          <button
            type="button"
            className="user-menu__item user-menu__item--danger"
            role="menuitem"
            onClick={logout}
            disabled={busy}
          >
            <IconLogout size={18} />
            <span>{busy ? "در حال خروج…" : "خروج"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
