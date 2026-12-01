/**
 * The seven Worlds (D9 — fixed set). Each World is an independent axis of
 * discovery, not a category tree. Icons are text glyphs to avoid inventing
 * brand iconography; real icons come from the brandbook export later.
 */
export interface World {
  id: string;
  label: string;
  icon: string;
  blurb: string;
}

export const WORLDS: World[] = [
  { id: "آرامش", label: "آرامش", icon: "☾", blurb: "سکوت، تنفس، بازیابی انرژی" },
  { id: "ماجراجویی", label: "ماجراجویی", icon: "⛰", blurb: "هیجان، چالش، کشف تازه" },
  { id: "اجتماعی", label: "اجتماعی", icon: "◍", blurb: "دور هم جمع شدن، آدم‌های تازه" },
  { id: "خلاقیت", label: "خلاقیت", icon: "✦", blurb: "ساختن، ساختن، ساختن" },
  { id: "فرهنگ", label: "فرهنگ", icon: "❖", blurb: "هنر، تاریخ، روایت شهر" },
  { id: "طبیعت", label: "طبیعت", icon: "❦", blurb: "بیرون از دیوار، هوای آزاد" },
  { id: "شبانه", label: "شبانه", icon: "☄", blurb: "شهر بعد از تاریکی" },
];

export const WORLD_LABELS = WORLDS.map((w) => w.id);

export function worldById(id: string): World | undefined {
  return WORLDS.find((w) => w.id === id);
}
