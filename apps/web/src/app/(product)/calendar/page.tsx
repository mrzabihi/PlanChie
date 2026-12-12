import Link from "next/link";
import {
  toJalali,
  toGregorian,
  jalaliMonthName,
  jalaliMonthLength,
  jalaliWeekday,
  PERSIAN_WEEKDAYS,
  faDigits,
  windowEdges,
  type DiscoveryWhen,
} from "@planchie/core";

export const metadata = { title: "تقویم شهر" };
export const dynamic = "force-dynamic";

const TEHRAN_OFFSET_MS = 3.5 * 3600_000;

/** Gregorian y/m/d in Asia/Tehran for an instant. */
function tehranGregorianParts(now: number): { gy: number; gm: number; gd: number } {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    fmt
      .formatToParts(new Date(now))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  );
  return { gy: Number(parts.year), gm: Number(parts.month), gd: Number(parts.day) };
}

/** Tehran-midnight epoch ms for a Gregorian civil date. */
function tehranDayStart(gy: number, gm: number, gd: number): number {
  return Date.UTC(gy, gm - 1, gd) - TEHRAN_OFFSET_MS;
}

/** Coarse discovery bucket for a calendar day (the `when` lens). */
function bucketForDay(dayStart: number, now: number): DiscoveryWhen | null {
  const edges = windowEdges(now);
  if (dayStart < edges.dayStart) return null; // past
  if (dayStart === edges.dayStart) return "tonight"; // rest of today
  if (dayStart < edges.weekEnd) return "week";
  if (dayStart < edges.soonEnd) return "soon";
  return null;
}

const BUCKET_LABEL: Record<DiscoveryWhen, string> = {
  now: "الان",
  tonight: "امشب",
  week: "این هفته",
  soon: "به‌زودی",
};

function normalizeMonth(now: number, jyRaw?: string, jmRaw?: string) {
  const { gy, gm, gd } = tehranGregorianParts(now);
  const today = toJalali(gy, gm, gd);
  const jy = jyRaw ? Number(jyRaw) : today.jy;
  const jm = jmRaw ? Number(jmRaw) : today.jm;
  const year = Number.isFinite(jy) ? jy : today.jy;
  const month = Number.isFinite(jm) && jm >= 1 && jm <= 12 ? jm : today.jm;
  return { today, year, month };
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const now = Date.now();
  const { today, year, month } = normalizeMonth(
    now,
    typeof params.jy === "string" ? params.jy : undefined,
    typeof params.jm === "string" ? params.jm : undefined,
  );

  const firstWeekday = jalaliWeekday(year, month, 1);
  const length = jalaliMonthLength(year, month);

  const prev = month === 1 ? { jy: year - 1, jm: 12 } : { jy: year, jm: month - 1 };
  const next = month === 12 ? { jy: year + 1, jm: 1 } : { jy: year, jm: month + 1 };

  const cells: Array<{ jd: number | null; dayStart: number; bucket: DiscoveryWhen | null; isToday: boolean }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ jd: null, dayStart: 0, bucket: null, isToday: false });
  }
  for (let jd = 1; jd <= length; jd += 1) {
    const g = toGregorian(year, month, jd);
    const dayStart = tehranDayStart(g.gy, g.gm, g.gd);
    cells.push({
      jd,
      dayStart,
      bucket: bucketForDay(dayStart, now),
      isToday: year === today.jy && month === today.jm && jd === today.jd,
    });
  }

  return (
    <div className="container container--narrow">
      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">تقویم شهر</span>
          <h1 className="page-head__title">
            {jalaliMonthName(month)} {faDigits(year)}
          </h1>
          <p className="page-head__lead">
            یک روز را انتخاب کن تا ببینی همان روز در کشف تجربه چه خبر است — با بازهٔ زمانی همان‌روز.
          </p>
        </div>
      </header>

      <div className="jalali">
        <div className="jalali__nav">
          <Link href={`/calendar?jy=${prev.jy}&jm=${prev.jm}`} className="btn btn--ghost btn--sm">
            ماه قبل
          </Link>
          <span className="jalali__today">
            امروز: {faDigits(today.jd)} {jalaliMonthName(today.jm)} {faDigits(today.jy)}
          </span>
          <Link href={`/calendar?jy=${next.jy}&jm=${next.jm}`} className="btn btn--ghost btn--sm">
            ماه بعد
          </Link>
        </div>

        <div className="jalali__grid" role="grid" aria-label="تقویم ماه">
          <div className="jalali__weekdays">
            {PERSIAN_WEEKDAYS.map((w) => (
              <span key={w} className="jalali__weekday">
                {w}
              </span>
            ))}
          </div>
          <div className="jalali__days">
            {cells.map((c, i) =>
              c.jd === null ? (
                <span key={`e-${i}`} className="jalali__day jalali__day--empty" aria-hidden="true" />
              ) : (
                <span key={c.jd} className="jalali__day-wrap">
                  {c.bucket ? (
                    <Link
                      href={`/discover?when=${c.bucket}`}
                      className={`jalali__day${c.isToday ? " jalali__day--today" : ""}`}
                      aria-label={`${faDigits(c.jd)} ${jalaliMonthName(month)} — ${BUCKET_LABEL[c.bucket]}`}
                    >
                      {faDigits(c.jd)}
                    </Link>
                  ) : (
                    <span
                      className={`jalali__day jalali__day--off${c.isToday ? " jalali__day--today" : ""}`}
                      aria-hidden={c.isToday ? undefined : "true"}
                    >
                      {faDigits(c.jd)}
                    </span>
                  )}
                </span>
              ),
            )}
          </div>
        </div>

        <p className="sample-note2" role="note">
          بازه‌های روزها تقریبی‌اند (امشب / این هفته / به‌زودی) — داده‌ی رویدادها نمونه‌ی توسعه است.
        </p>
      </div>
    </div>
  );
}
