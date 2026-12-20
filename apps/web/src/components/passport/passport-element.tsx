"use client";

import { createElement, useEffect, useRef, useState } from "react";
import type { HTMLAttributes } from "react";
import type { PassportProfileData } from "@/lib/passport/types";

/**
 * Thin React wrapper around the `<planchie-passport>` V2 web component.
 *
 * - The script (`/planchie-v2/passport.js`) is loaded exactly once per page via
 *   a module-level singleton, so multiple instances never double-inject it.
 * - `profile` is a plain object that we assign onto the element's `profile`
 *   property (the component re-reads it in `connectedCallback`/setter).
 * - `experience-select` bubbles out; we forward the selected stamp id to
 *   `onSelect` so the host page can navigate / react.
 */

// Module-level promise: the script is injected once per page lifetime.
let scriptPromise: Promise<boolean> | null = null;

function loadPassportScript(): Promise<boolean> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector(
      'script[data-planchie-passport]',
    ) as HTMLScriptElement | null;
    if (existing) {
      resolve(true);
      return;
    }
    const s = document.createElement("script");
    s.src = "/planchie-v2/passport.js";
    s.async = true;
    s.setAttribute("data-planchie-passport", "");
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
  return scriptPromise;
}

interface PassportElementProps {
  profile: PassportProfileData;
  cover?: string;
  onSelect?: (id: string) => void;
  /** PS01 — open the booklet immediately on arrival (e.g. from «زندگی من»). */
  open?: boolean;
}

export function PassportElement({ profile, cover, onSelect, open = false }: PassportElementProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  // Serialize so effect re-runs only on a real content change.
  const profileKey = JSON.stringify(profile);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await loadPassportScript();
      if (cancelled || !ok) {
        if (!cancelled && !ok) setFailed(true);
        return;
      }
      // The element already exists in the DOM (rendered below); wait for the
      // custom element to be registered, then bind.
      const host = hostRef.current;
      if (!host) return;
      const el = host.querySelector("planchie-passport") as (HTMLElement & {
        profile?: unknown;
      }) | null;
      if (!el) return;
      try {
        await customElements.whenDefined("planchie-passport");
      } catch {
        if (!cancelled) setFailed(true);
        return;
      }
      if (cancelled) return;
      el.profile = profile;
      // PS01 — when arriving from «زندگی من» with ?open=1, open the booklet
      // once the profile is bound. The component exposes `toggleBook`.
      if (openRef.current) {
        const toggle = (el as HTMLElement & { toggleBook?: (state: boolean, focus?: boolean) => void })
          .toggleBook;
        if (typeof toggle === "function") toggle.call(el, true, true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileKey]);

  // Bind the custom event once, delegating from the host (events are composed).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail;
      if (detail?.id) onSelectRef.current?.(detail.id);
    };
    host.addEventListener("experience-select", handler);
    return () => host.removeEventListener("experience-select", handler);
  }, []);

  if (failed) {
    return (
      <div className="passport-element-fallback" role="status">
        <p>گذرنامه بارگیری نشد.</p>
        <p className="subtle">اتصال خود را بررسی کن و دوباره تلاش کن.</p>
      </div>
    );
  }

  return (
    <div ref={hostRef} className="passport-element">
      {createElement("planchie-passport", {
        cover: cover ?? "/planchie-v2/passport-cover.webp",
      } as HTMLAttributes<HTMLElement> & { cover?: string })}
    </div>
  );
}
