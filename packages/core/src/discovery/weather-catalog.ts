/**
 * Weather catalog — the 12 destinations of the glass weather card
 * (PlanChie-Map-Simo.md §4). City coordinates are well-known geographic
 * facts (approximate civic centres); the weather values themselves are
 * fetched live from Open-Meteo at query time and carry their own
 * source/checked_at.
 */

export interface WeatherDest {
  id: string;
  cityFa: string;
  regionFa: string;
  lat: number;
  lng: number;
}

export const WEATHER_DESTINATIONS: readonly WeatherDest[] = [
  { id: "tehran", cityFa: "تهران", regionFa: "پایتخت", lat: 35.6892, lng: 51.389 },
  { id: "isfahan", cityFa: "اصفهان", regionFa: "مرکز", lat: 32.6546, lng: 51.668 },
  { id: "shiraz", cityFa: "شیراز", regionFa: "فارس", lat: 29.5918, lng: 52.5837 },
  { id: "tabriz", cityFa: "تبریز", regionFa: "آذربایجان", lat: 38.0804, lng: 46.2919 },
  { id: "mashhad", cityFa: "مشهد", regionFa: "خراسان", lat: 36.2605, lng: 59.6168 },
  { id: "yazd", cityFa: "یزد", regionFa: "کویر", lat: 31.8974, lng: 54.3569 },
  { id: "kerman", cityFa: "کرمان", regionFa: "کرمان", lat: 30.2839, lng: 57.0834 },
  { id: "rasht", cityFa: "رشت", regionFa: "گیلان", lat: 37.2808, lng: 49.5832 },
  { id: "ardabil", cityFa: "اردبیل", regionFa: "سرزمین سبز", lat: 38.2537, lng: 48.2976 },
  { id: "bandarabbas", cityFa: "بندرعباس", regionFa: "خلیج فارس", lat: 27.1832, lng: 56.2666 },
  { id: "qeshm", cityFa: "قشم", regionFa: "جزیره", lat: 26.9571, lng: 56.2719 },
  { id: "sanandaj", cityFa: "سنندج", regionFa: "کردستان", lat: 35.3144, lng: 46.9923 },
] as const;

export function weatherDestById(id: string): WeatherDest | undefined {
  return WEATHER_DESTINATIONS.find((d) => d.id === id);
}

/** Human-readable Persian phrase for an Open-Meteo weather_code. */
export function weatherCodeFa(code: number): string {
  if (code === 0) return "آفتابی";
  if (code <= 2) return "کمی ابری";
  if (code === 3) return "ابری";
  if (code <= 48) return "مه‌آلود";
  if (code <= 57) return "نم‌باران";
  if (code <= 67) return "بارانی";
  if (code <= 77) return "برفی";
  if (code <= 82) return "رگبار";
  if (code <= 86) return "کولاک";
  if (code <= 94) return "تگرگ";
  return "طوفانی";
}