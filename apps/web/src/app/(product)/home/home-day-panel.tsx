"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { DayPanelData } from "./home-data";
import { IconCalendar, IconClock, IconPin } from "@/components/ui/icons";

function tehranTime(): string {
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

/**
 * Day panel (پنل روز) — city, live clock, Jalali date, honest weather and a
 * calendar entry. Independent of the hero slides (PlanChie-Simo.md).
 */
export function HomeDayPanel({ data }: { data: DayPanelData }) {
  const [time, setTime] = useState(data.time);

  useEffect(() => {
    setTime(tehranTime());
    const id = setInterval(() => setTime(tehranTime()), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <aside className="day-panel" aria-label="امروز در تهران">
      <div className="day-panel__city">
        <IconPin size={16} />
        <span className="day-panel__city-name">تهران</span>
        <span className="day-panel__time">
          <IconClock size={14} />
          {time}
        </span>
      </div>

      <div className="day-panel__date">
        <span className="day-panel__weekday">{data.weekday}</span>
        <span className="day-panel__full">
          {data.day} {data.month} {data.year}
        </span>
      </div>

      <dl className="day-panel__facts">
        <div className="day-panel__fact">
          <dt>هوا</dt>
          <dd>دادهٔ زنده در انتظار تأیید</dd>
        </div>
        <div className="day-panel__fact">
          <dt>همین حالا</dt>
          <dd>{data.liveCount.toLocaleString("fa-IR")} تجربهٔ در جریان</dd>
        </div>
      </dl>

      <Link href="/calendar" className="day-panel__cal">
        <IconCalendar size={16} />
        <span>تقویم شهر</span>
      </Link>
    </aside>
  );
}
