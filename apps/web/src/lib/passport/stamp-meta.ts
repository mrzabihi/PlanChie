/**
 * Stamp display metadata (J4 + GINI M3). Shared by the server profile builder
 * and the passport route so the same labels/icons are used everywhere.
 *
 * Everything demo-related is نمونه/توسعه and labeled as such — never presented
 * as real history.
 */

export interface StampableDemo {
  id: string;
  title: string;
  world: string;
  city: string;
  /** A past end time so the demo experience is always "ended" (stampable). */
  endsAt: string;
}

const DEMO = {
  id: "demo-night-walk",
  title: "شب‌گردی در خیابان‌های تهران",
  world: "شبانه",
  city: "تهران",
} as const;

export function demoStampable(): StampableDemo {
  return {
    ...DEMO,
    endsAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  };
}

export function isDemoStamp(planId: string): boolean {
  return planId === DEMO.id;
}

/** Resolve a stamp's display title. Demo stamps map to their demo title. */
export function stampTitle(planId: string, world: string | null): string {
  if (planId === DEMO.id) return DEMO.title;
  return world ? `تجربهٔ ${world}` : "تجربه";
}

/** Resolve a stamp's city label; unknown locations fall back to «آنلاین». */
export function stampCity(planId: string): string {
  return planId === DEMO.id ? DEMO.city : "آنلاین";
}

// V2 seal icons: 0 کوه · 1 موسیقی · 2 کافه · 3 کتاب · 4 گالری · 5 طبیعت
const WORLD_ICONS: Record<string, number> = {
  طبیعت: 5,
  گردش: 5,
  بیرون: 5,
  ماجراجویی: 0,
  صعود: 0,
  ورزش: 0,
  شبانه: 0,
  موسیقی: 1,
  کنسرت: 1,
  کافه: 2,
  غذا: 2,
  چای: 2,
  آرامش: 2,
  کتاب: 3,
  ادبیات: 3,
  فرهنگ: 3,
  یادگیری: 3,
  هنر: 4,
  گالری: 4,
  خلاقیت: 4,
  سینما: 4,
};

export function worldIcon(world: string | null): number {
  return world ? (WORLD_ICONS[world] ?? 0) : 0;
}
