import Link from "next/link";
import {
  faDigits,
  formatJalali,
  getCalendarMonth,
  jalaliMonthLength,
  jalaliMonthName,
  jalaliWeekday,
  PERSIAN_WEEKDAYS,
  toGregorian,
  toJalali,
  type CalendarEvent,
} from "@planchie/core";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { WorldIcon } from "@/components/ui/world-icon";
import { IconArrowLeft, IconCalendar, IconPin } from "@/components/ui/icons";

export const metadata = { title: "تقویم اتفاقات" };
export const dynamic = "force-dynamic";

const DELIVERY_LABEL = { onsite: "حضوری", online: "آنلاین", hybrid: "ترکیبی" } as const;

const timeFmt = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tehran",
});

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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Tehran dayKey (YYYY-MM-DD) for a Jalali civil date. */
function dayKeyOf(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`;
}

/** Clamp a raw query number into a valid Jalali month/year. */
function normalizeMonth(now: number, jyRaw?: string, jmRaw?: string) {
  const { gy, gm, gd } = tehranGregorianParts(now);
  const today = toJalali(gy, gm, gd);
  const jy = jyRaw ? Number(jyRaw) : today.jy;
  const jm = jmRaw ? Number(jmRaw) : today.jm;
  const year = Number.isFinite(jy) && jy >= 1200 && jy <= 1700 ? jy : today.jy;
  const month = Number.isFinite(jm) && jm >= 1 && jm <= 12 ? jm : today.jm;
  return { today, year, month };
}

function monthHref(jy: number, jm: number): string {
  return `/calendar?jy=${jy}&jm=${jm}`;
}

function dayHref(jy: number, jm: number, jd: number): string {
  return `/calendar?jy=${jy}&jm=${jm}&day=${jd}`;
}

/** One event row inside the selected-day panel. */
function EventRow({ ev }: { ev: CalendarEvent }) {
  const time = ev.startsAt ? timeFmt.format(new Date(ev.startsAt)) : null;
  return (
    <li className="cal-event">
      <Link href={`/plans/${ev.id}`} className="cal-event__link">
        <span className="cal-event__time" aria-hidden="true">
          {time ?? "—"}
        </span>
        <span className="cal-event__body">
          <span className="cal-event__title">{ev.title}</span>
          <span className="cal-event__meta">
            {ev.world && (
              <span className="cal-event__world">
                <WorldIcon world={ev.world} size={13} />
                {ev.world}
              </span>
            )}
            <span>{DELIVERY_LABEL[ev.deliveryMode]}</span>
            <span>{ev.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
            {ev.venueName && (
              <span className="cal-event__venue">
                <IconPin size={12} />
                {ev.venueName}
              </span>
            )}
          </span>
        </span>
        <span className="cal-event__flags">
          {ev.live && <span className="cal-event__live">زنده</span>}
          {ev.demo && <span className="cal-event__demo">نمونه</span>}
          <span className="cal-event__arrow" aria-hidden="true">
            <IconArrowLeft size={16} />
          </span>
        </span>
      </Link>
    </li>
  );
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

  const result = await getCalendarMonth(year, month, now);
  const length = jalaliMonthLength(year, month);
  const firstWeekday = jalaliWeekday(year, month, 1);

  const isCurrentMonth = year === today.jy && month === today.jm;

  // Selected day: an explicit ?day= wins, else today (when in this month), else 1.
  const dayRaw = typeof params.day === "string" ? Number(params.day) : NaN;
  const selectedDay =
    Number.isFinite(dayRaw) && dayRaw >= 1 && dayRaw <= length
      ? dayRaw
      : isCurrentMonth
        ? today.jd
        : 1;
  const selectedKey = dayKeyOf(year, month, selectedDay);
  const selectedEvents = result.byDay[selectedKey] ?? [];

  const prev = month === 1 ? { jy: year - 1, jm: 12 } : { jy: year, jm: month - 1 };
  const next = month === 12 ? { jy: year + 1, jm: 1 } : { jy: year, jm: month + 1 };

  // Build the grid: leading blanks, then one cell per day with its event count.
  const cells: Array<{ jd: number | null; count: number; isToday: boolean; isSelected: boolean }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ jd: null, count: 0, isToday: false, isSelected: false });
  }
  for (let jd = 1; jd <= length; jd += 1) {
    const key = dayKeyOf(year, month, jd);
    cells.push({
      jd,
      count: result.byDay[key]?.length ?? 0,
      isToday: isCurrentMonth && jd === today.jd,
      isSelected: jd === selectedDay,
    });
  }

  const breadcrumbs = getBreadcrumbs("/calendar");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">تقویم اتفاقات</span>
          <h1 className="page-head__title">
            {jalaliMonthName(month)} {faDigits(year)}
          </h1>
          <p className="page-head__lead">
            هر روز را بزن تا ببینی همان روز چه تجربه‌هایی در جریان است
          </p>
        </div>
      </header>

      <div className="cal">
        <div className="cal__nav">
          <Link
            href={monthHref(prev.jy, prev.jm)}
            className="cal__nav-btn"
            aria-label={`ماه قبل، ${jalaliMonthName(prev.jm)} ${faDigits(prev.jy)}`}
          >
            <IconArrowLeft size={18} className="cal__nav-icon cal__nav-icon--prev" />
            <span className="cal__nav-label">{jalaliMonthName(prev.jm)}</span>
          </Link>

          <div className="cal__nav-center">
            <span className="cal__month">
              {jalaliMonthName(month)} {faDigits(year)}
            </span>
            {!isCurrentMonth && (
              <Link href="/calendar" className="cal__today-link">
                برو به امروز
              </Link>
            )}
          </div>

          <Link
            href={monthHref(next.jy, next.jm)}
            className="cal__nav-btn"
            aria-label={`ماه بعد، ${jalaliMonthName(next.jm)} ${faDigits(next.jy)}`}
          >
            <span className="cal__nav-label">{jalaliMonthName(next.jm)}</span>
            <IconArrowLeft size={18} className="cal__nav-icon cal__nav-icon--next" />
          </Link>
        </div>

        <div className="cal__grid" role="grid" aria-label={`تقویم ${jalaliMonthName(month)} ${faDigits(year)}`}>
          <div className="cal__weekdays" role="row">
            {PERSIAN_WEEKDAYS.map((w) => (
              <span key={w} className="cal__weekday" role="columnheader">
                {w}
              </span>
            ))}
          </div>
          <div className="cal__days" role="rowgroup">
            {cells.map((c, i) =>
              c.jd === null ? (
                <span key={`e-${i}`} className="cal__cell cal__cell--empty" aria-hidden="true" />
              ) : (
                <Link
                  key={c.jd}
                  href={dayHref(year, month, c.jd)}
                  className={`cal__cell${c.isToday ? " is-today" : ""}${
                    c.isSelected ? " is-selected" : ""
                  }${c.count > 0 ? " has-events" : ""}`}
                  aria-current={c.isSelected ? "date" : undefined}
                  aria-label={`${formatJalali(year, month, c.jd)}${
                    c.count > 0 ? `، ${faDigits(c.count)} تجربه` : "، بدون تجربه"
                  }`}
                >
                  <span className="cal__daynum">{faDigits(c.jd)}</span>
                  {c.count > 0 && (
                    <span className="cal__dots" aria-hidden="true">
                      {Array.from({ length: Math.min(c.count, 3) }).map((_, d) => (
                        <span key={d} className="cal__dot" />
                      ))}
                    </span>
                  )}
                </Link>
              ),
            )}
          </div>
        </div>

        <section className="cal__day" aria-labelledby="cal-day-heading">
          <div className="cal__day-head">
            <h2 id="cal-day-heading" className="cal__day-title">
              {formatJalali(year, month, selectedDay)}
            </h2>
            <span className="cal__day-count">
              {selectedEvents.length > 0
                ? `${faDigits(selectedEvents.length)} تجربه`
                : "بدون تجربه"}
            </span>
          </div>

          {selectedEvents.length > 0 ? (
            <ul className="cal__events">
              {selectedEvents.map((ev) => (
                <EventRow key={ev.id} ev={ev} />
              ))}
            </ul>
          ) : (
            <div className="cal__empty">
              <span className="cal__empty-icon" aria-hidden="true">
                <IconCalendar size={24} />
              </span>
              <p className="cal__empty-title">این روز هنوز تجربه‌ای ندارد</p>
              <p className="cal__empty-text">
                می‌توانی خودت اولین نفر باشی و برای همین روز یک پلن بسازی
              </p>
              <Link
                href={`/plans/new?jy=${year}&jm=${month}&jd=${selectedDay}`}
                className="btn btn--sm"
              >
                ساخت پلن برای این روز
              </Link>
            </div>
          )}
        </section>

        {result.mode === "demo" && result.notice_fa && (
          <p className="sample-note2" role="note">
            {result.notice_fa}
          </p>
        )}
      </div>
    </div>
  );
}
