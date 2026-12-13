/**
 * Weather condition icons — hand-drawn-feel vector glyphs keyed by the raw
 * Open-Meteo WMO weather code. Deliberately NOT emoji (the product never ships
 * emoji as a final asset) and never the sole carrier of meaning: every card
 * also prints the Persian condition text beside the icon.
 *
 * Warm PlanChie palette: gold sun, earth clouds, muted blue rain/snow.
 */

export type WeatherKind = "clear" | "partly" | "cloud" | "fog" | "drizzle" | "rain" | "snow" | "storm";

/** Map a WMO weather code to one of eight icon kinds. */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloud";
  if (code <= 48) return "fog";
  if (code <= 57) return "drizzle";
  if (code <= 67) return "rain";
  if (code <= 77) return "snow";
  if (code <= 82) return "rain";
  if (code <= 86) return "snow";
  if (code <= 94) return "storm";
  return "storm";
}

interface WeatherIconProps {
  code: number;
  size?: number;
  className?: string;
}

export function WeatherIcon({ code, size = 28, className }: WeatherIconProps) {
  const kind = weatherKind(code);
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 32 32",
    fill: "none",
    "aria-hidden": true as const,
    focusable: false as const,
    className,
  };

  switch (kind) {
    case "clear":
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="6.2" fill="var(--gold-500, #c6a154)" />
          <g stroke="var(--gold-500, #c6a154)" strokeWidth="2" strokeLinecap="round">
            <path d="M16 3.5v3.2M16 25.3v3.2M3.5 16h3.2M25.3 16h3.2M7.2 7.2l2.3 2.3M22.5 22.5l2.3 2.3M24.8 7.2l-2.3 2.3M9.5 22.5l-2.3 2.3" />
          </g>
        </svg>
      );
    case "partly":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="5" fill="var(--gold-500, #c6a154)" />
          <path
            d="M13 24.5a5 5 0 0 1 .6-9.96 6.5 6.5 0 0 1 12.3 1.9A4.2 4.2 0 0 1 25 24.5H13Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.4"
          />
        </svg>
      );
    case "cloud":
      return (
        <svg {...common}>
          <path
            d="M9 24.5a5.2 5.2 0 0 1 .7-10.36 7 7 0 0 1 13.2 2.1A4.4 4.4 0 0 1 22 24.5H9Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.5"
          />
        </svg>
      );
    case "fog":
      return (
        <svg {...common}>
          <path
            d="M9 18.5a5 5 0 0 1 .7-9.96 6.8 6.8 0 0 1 12.8 2A4.2 4.2 0 0 1 21.5 18.5H9Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.4"
          />
          <g stroke="var(--earth-700, #6b5f4e)" strokeWidth="1.6" strokeLinecap="round" opacity="0.75">
            <path d="M8 22.5h16M10 26h12" />
          </g>
        </svg>
      );
    case "drizzle":
      return (
        <svg {...common}>
          <path
            d="M9 18.5a5 5 0 0 1 .7-9.96 6.8 6.8 0 0 1 12.8 2A4.2 4.2 0 0 1 21.5 18.5H9Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.4"
          />
          <g stroke="var(--info-600, #6f93a8)" strokeWidth="1.7" strokeLinecap="round">
            <path d="M12 22.5l-1 2.6M17 22.5l-1 2.6M22 22.5l-1 2.6" />
          </g>
        </svg>
      );
    case "rain":
      return (
        <svg {...common}>
          <path
            d="M9 17.5a5 5 0 0 1 .7-9.96 6.8 6.8 0 0 1 12.8 2A4.2 4.2 0 0 1 21.5 17.5H9Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.4"
          />
          <g stroke="var(--info-600, #6f93a8)" strokeWidth="1.9" strokeLinecap="round">
            <path d="M11.5 21l-1.4 4M16.5 21l-1.4 4M21.5 21l-1.4 4" />
          </g>
        </svg>
      );
    case "snow":
      return (
        <svg {...common}>
          <path
            d="M9 17.5a5 5 0 0 1 .7-9.96 6.8 6.8 0 0 1 12.8 2A4.2 4.2 0 0 1 21.5 17.5H9Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.4"
          />
          <g stroke="var(--info-600, #6f93a8)" strokeWidth="1.6" strokeLinecap="round">
            <path d="M11 22v4M9.3 23l3.4 2M12.7 23l-3.4 2M21 22v4M19.3 23l3.4 2M22.7 23l-3.4 2" />
          </g>
        </svg>
      );
    case "storm":
      return (
        <svg {...common}>
          <path
            d="M9 16.5a5 5 0 0 1 .7-9.96 6.8 6.8 0 0 1 12.8 2A4.2 4.2 0 0 1 21.5 16.5H9Z"
            fill="var(--color-surface-3, #d8cbb4)"
            stroke="var(--earth-700, #6b5f4e)"
            strokeWidth="1.4"
          />
          <path d="M16.5 18l-3 5h3l-2 5 6-7h-3l2-3h-3Z" fill="var(--gold-500, #c6a154)" stroke="var(--gold-600, #cbb183)" strokeWidth="0.8" strokeLinejoin="round" />
        </svg>
      );
  }
}
