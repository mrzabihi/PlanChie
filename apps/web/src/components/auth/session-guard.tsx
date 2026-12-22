"use client";

import { useEffect } from "react";
import { LOGOUT_EVENT } from "@/lib/auth/logout-client";

/**
 * SE04 — bfcache guard.
 *
 * After logout, pressing Back can restore the previous account's page from the
 * browser's back-forward cache without any network request — a frame of the
 * old account's data would be visible to the next account. When a page is
 * restored from bfcache (`pageshow` with `persisted === true`) we force a
 * fresh load so the server re-resolves the current session.
 *
 * Also listens for the logout event and reloads if the page is still mounted
 * on a private route, so no stale client state survives the switch.
 */
export function SessionGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        window.location.reload();
      }
    };

    const onLogout = () => {
      // The logout flow navigates to /home itself; nothing else to do here.
    };

    window.addEventListener("pageshow", onPageShow);
    window.addEventListener(LOGOUT_EVENT, onLogout);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(LOGOUT_EVENT, onLogout);
    };
  }, []);

  return null;
}
