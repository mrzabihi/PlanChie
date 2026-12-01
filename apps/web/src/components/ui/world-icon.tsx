/**
 * WorldIcon — a small, consistent line-icon set for the seven experience worlds.
 *
 * These are neutral, geometric line icons (stroke = currentColor) so they inherit
 * the design-system color and never read as placeholder glyphs. They are
 * decorative by default (aria-hidden); the world label always accompanies them.
 */
type WorldIconProps = {
  world: string;
  size?: number;
  className?: string;
};

const PATHS: Record<string, React.ReactNode> = {
  // آرامش — calm: a crescent moon
  آرامش: (
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
  ),
  // ماجراجویی — adventure: a mountain peak
  ماجراجویی: (
    <>
      <path d="M3 19 9 8l4 6 2-3 6 8Z" />
      <path d="M9 8l2 3" />
    </>
  ),
  // اجتماعی — social: two overlapping people
  اجتماعی: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M16 6.5a3 3 0 0 1 0 5.5" />
      <path d="M17 14a5 5 0 0 1 3.5 5" />
    </>
  ),
  // خلاقیت — creativity: a spark / star
  خلاقیت: (
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
  ),
  // فرهنگ — culture: an open book
  فرهنگ: (
    <>
      <path d="M12 6c-1.5-1.2-3.5-1.8-6-1.8V18c2.5 0 4.5.6 6 1.8 1.5-1.2 3.5-1.8 6-1.8V4.2C15.5 4.2 13.5 4.8 12 6Z" />
      <path d="M12 6v13.8" />
    </>
  ),
  // طبیعت — nature: a leaf
  طبیعت: (
    <>
      <path d="M5 19c0-8 5-13 14-13 0 9-5 14-13 14" />
      <path d="M5 19c3-3 6-5 10-6" />
    </>
  ),
  // شبانه — night: a moon with stars
  شبانه: (
    <>
      <path d="M19 14.5A7 7 0 1 1 9.5 5a5.5 5.5 0 0 0 9.5 9.5Z" />
      <path d="M18 4v2M17 5h2" />
    </>
  ),
};

export function WorldIcon({ world, size = 24, className = "" }: WorldIconProps) {
  const content = PATHS[world] ?? PATHS["خلاقیت"];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {content}
    </svg>
  );
}
