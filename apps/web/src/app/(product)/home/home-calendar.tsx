import Link from "next/link";
import { toJalali, formatJalali } from "@planchie/core";
import { IconCalendar } from "@/components/ui/icons";

/**
 * Compact "تقویم شهر" entry — shows today's Jalali date and links to the
 * interactive month calendar (TD-06). Server component; no client state.
 */
export function HomeCalendar({ now }: { now: number }) {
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
  const today = toJalali(Number(parts.year), Number(parts.month), Number(parts.day));

  return (
    <Link href="/calendar" className="home-cal card">
      <span className="home-cal__icon" aria-hidden="true">
        <IconCalendar size={22} />
      </span>
      <span className="home-cal__body">
        <span className="home-cal__label">تقویم شهر</span>
        <span className="home-cal__date">{formatJalali(today.jy, today.jm, today.jd)}</span>
        <span className="home-cal__hint">یک روز را انتخاب کن — همان روز روی نقشه</span>
      </span>
    </Link>
  );
}
