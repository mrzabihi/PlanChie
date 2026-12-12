"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { IconPlus } from "@/components/ui/icons";

/**
 * The mobile bottom-nav center «+» action, with the PlanChie mascot playing a
 * one-shot sprite animation beside it.
 *
 * Contract (owner directive):
 *  • The button's real action is unchanged — it is still a link to /plans/new
 *    with the accessible name «ساخت پلن». The animation never delays it.
 *  • The mascot is purely decorative: `aria-hidden`, `pointer-events: none`,
 *    so every tap/click lands on the link itself.
 *  • The sprite plays ONCE per interaction (hover, keyboard focus, or tap),
 *    never loops. Re-triggering restarts cleanly from frame 0.
 *  • `prefers-reduced-motion` shows only the standing frame (frame 0).
 *  • The sprite is a CSS background, so a failed/absent image simply renders
 *    nothing — the «+» and the link keep working with no dependency on it.
 *
 * Sprite geometry: 1536×341 px, six 256×341 frames, left→right:
 *   standing · step 1 · step 2 · draw magnifier · look · return to standing.
 */
export function MascotCreateButton({ active }: { active: boolean }) {
  const [playing, setPlaying] = useState(false);
  const restartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const play = useCallback(() => {
    // Restart from frame 0 even if a previous run is mid-flight.
    setPlaying(false);
    if (restartTimer.current) clearTimeout(restartTimer.current);
    // A short gap lets the class removal commit before re-adding it, so a
    // rapid re-trigger replays from the first frame instead of jumping.
    restartTimer.current = setTimeout(() => setPlaying(true), 16);
  }, []);

  const stop = useCallback(() => {
    if (restartTimer.current) clearTimeout(restartTimer.current);
    setPlaying(false);
  }, []);

  return (
    <Link
      href="/plans/new"
      className={`bottom-nav__create${active ? " is-active" : ""}`}
      aria-current={active ? "page" : undefined}
      aria-label="ساخت پلن"
      onPointerEnter={play}
      onFocus={play}
      onPointerDown={play}
    >
      <span
        className={`bottom-nav__mascot${playing ? " is-playing" : ""}`}
        aria-hidden="true"
        onAnimationEnd={stop}
      />
      <span className="bottom-nav__plus" aria-hidden="true">
        <IconPlus size={13} />
      </span>
    </Link>
  );
}
