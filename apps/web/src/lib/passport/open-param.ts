/**
 * PS01 — «گذرنامه‌ام را مثل یک دفترچه باز کنم».
 *
 * The «زندگی من» passport cover links to `/passport?open=1` so the booklet
 * opens immediately on arrival. This helper keeps the query parsing in one
 * place and tolerant of Next.js `searchParams` shapes (string | string[]).
 */
export function isPassportOpenParam(value: string | string[] | undefined): boolean {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "1" || raw === "true";
}
