/**
 * Custom, hand-built SVG art for the landing — PlanChie's own visual language.
 * No stock icons, no generic glyphs. Everything is stroke line-art that
 * inherits `currentColor` so it adapts to day/night automatically.
 */

/** The living "Amber Path" that draws itself as the hero scrolls. */
export function HeroPath({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`lp-path ${className}`.trim()}
      viewBox="0 0 520 760"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="lp-path-grad" x1="0" y1="760" x2="520" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--color-path)" stopOpacity="0.15" />
          <stop offset="0.5" stopColor="var(--color-path)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--color-action-hover)" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id="lp-node-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--color-path)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--color-path)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* The route: a single continuous curve from a point up to the plan */}
      <path
        className="lp-path__line"
        pathLength={1}
        d="M60 720 C 150 660, 120 560, 210 520 S 360 470, 330 360 S 250 250, 320 170 S 430 120, 452 60"
        stroke="url(#lp-path-grad)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Nodes along the path: idea → people → plan */}
      <g className="lp-path__nodes">
        <circle cx="60" cy="720" r="26" fill="url(#lp-node-glow)" />
        <circle cx="60" cy="720" r="7" fill="var(--color-path)" />
        <circle cx="330" cy="360" r="22" fill="url(#lp-node-glow)" />
        <circle cx="330" cy="360" r="6" fill="var(--color-path)" />
        <circle cx="452" cy="60" r="30" fill="url(#lp-node-glow)" />
        <circle cx="452" cy="60" r="8" fill="var(--color-action-hover)" />
      </g>
    </svg>
  );
}

/** A small idea spark — the very start of the journey. */
export function Spark({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 6v10M24 32v10M6 24h10M32 24h10M11 11l7 7M30 30l7 7M37 11l-7 7M18 30l-7 7"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24" r="5" fill="currentColor" />
    </svg>
  );
}

type WorldKey =
  | "آرامش"
  | "ماجراجویی"
  | "اجتماعی"
  | "خلاقیت"
  | "فرهنگ"
  | "طبیعت"
  | "شبانه";

/** Seven bespoke line glyphs — one per World. */
export function WorldGlyph({ world, className = "" }: { world: string; className?: string }) {
  const common = {
    className,
    viewBox: "0 0 32 32",
    fill: "none",
    "aria-hidden": true as const,
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (world as WorldKey) {
    case "آرامش": // still water + crescent
      return (
        <svg {...common}>
          <path d="M6 20c3-2 6-2 9 0s6 2 9 0 4-1 4-1" />
          <path d="M6 25c3-2 6-2 9 0s6 2 9 0 4-1 4-1" />
          <path d="M20 6a6 6 0 1 0 6 8 5 5 0 0 1-6-8Z" />
        </svg>
      );
    case "ماجراجویی": // peak + flag
      return (
        <svg {...common}>
          <path d="M4 26 13 10l6 10 3-4 6 10Z" />
          <path d="M13 10V4l5 2-5 2" />
        </svg>
      );
    case "اجتماعی": // two people
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <circle cx="22" cy="14" r="3.2" />
          <path d="M5 26c0-4 3.5-6 7-6s7 2 7 6" />
          <path d="M20 26c0-3 2-4.5 4.5-4.5S29 23 29 26" />
        </svg>
      );
    case "خلاقیت": // spark burst
      return (
        <svg {...common}>
          <path d="M16 4v6M16 22v6M4 16h6M22 16h6M8 8l4 4M20 20l4 4M24 8l-4 4M12 20l-4 4" />
          <circle cx="16" cy="16" r="3" />
        </svg>
      );
    case "فرهنگ": // arch / gate
      return (
        <svg {...common}>
          <path d="M6 26V14a10 10 0 0 1 20 0v12" />
          <path d="M11 26v-9a5 5 0 0 1 10 0v9" />
          <path d="M4 26h24" />
        </svg>
      );
    case "طبیعت": // leaf
      return (
        <svg {...common}>
          <path d="M26 6C14 6 6 12 6 22c0 2 1 4 1 4s2-10 12-12" />
          <path d="M26 6c0 12-6 20-16 20" />
        </svg>
      );
    case "شبانه": // moon + stars
      return (
        <svg {...common}>
          <path d="M22 6a9 9 0 1 0 4 14 7 7 0 0 1-4-14Z" />
          <path d="M7 8v3M5.5 9.5h3M9 20v2M8 21h2" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="9" />
        </svg>
      );
  }
}
