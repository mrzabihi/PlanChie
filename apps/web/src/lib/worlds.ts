/**
 * The seven Worlds (D9 — fixed set). Each World is an independent axis of
 * discovery, not a category tree.
 *
 * Icons are drawn by `components/ui/world-icon.tsx` (a real line-icon family),
 * keyed by the world id — there is no text-glyph field here any more.
 */
export interface World {
  id: string;
  label: string;
  blurb: string;
  /** Clay illustration for this world (public path). */
  art: string;
}

export const WORLDS: World[] = [
  { id: "آرامش", label: "آرامش", blurb: "سکوت، تنفس، بازیابی انرژی", art: "/brand/worlds/world-calm.png" },
  { id: "ماجراجویی", label: "ماجراجویی", blurb: "هیجان، چالش، کشف تازه", art: "/brand/worlds/world-adventure.png" },
  { id: "اجتماعی", label: "اجتماعی", blurb: "دور هم جمع شدن، آدم‌های تازه", art: "/brand/worlds/world-social.png" },
  { id: "خلاقیت", label: "خلاقیت", blurb: "ساختن، ساختن، ساختن", art: "/brand/worlds/world-creativity.png" },
  { id: "فرهنگ", label: "فرهنگ", blurb: "هنر، تاریخ، روایت شهر", art: "/brand/worlds/world-culture.png" },
  { id: "طبیعت", label: "طبیعت", blurb: "بیرون از دیوار، هوای آزاد", art: "/brand/worlds/world-nature.png" },
  { id: "شبانه", label: "شبانه", blurb: "شهر بعد از تاریکی", art: "/brand/worlds/world-night.png" },
];

export const WORLD_LABELS = WORLDS.map((w) => w.id);

export function worldById(id: string): World | undefined {
  return WORLDS.find((w) => w.id === id);
}
