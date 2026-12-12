"use client";

import { useEffect } from "react";

/**
 * Registers the service worker in production.
 *
 * The build id is passed as `?v=` so the worker keys its cache by deploy — a
 * new build gets a new cache and the old one is purged on activate. Without
 * this, a fixed cache name served stale HTML/chunks and users saw old UI.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;

    const buildId = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(buildId)}`).catch(() => {
      /* registration failure is non-fatal */
    });
  }, []);

  return null;
}
