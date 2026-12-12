"use client";

import Image from "next/image";
import { useState } from "react";
import { Reveal } from "@/components/motion/reveal";

/**
 * Host + Trust landing sections, rebuilt from the approved reference
 * (Visual Identity/Assets/ILLUSTRATION/Host/PlanChie-Host/index.html).
 *
 * Structure:
 * - Host: copy + native radio role selector (میزبان فردی default /
 *   تیم و آژانس) beside the pottery-workshop scene (hosting.webp, 3:2,
 *   transparent, no crop, no frame).
 * - Trust: four principles with line icons, 4/2/1 columns.
 *
 * Accessibility: real fieldset/legend/radios with visible focus, arrow-key
 * navigation comes free from native radios; the panel swap is announced via
 * aria-live="polite". No :has() dependency — React state drives the swap.
 * Claims are matched to real project capabilities; anything not yet real is
 * phrased as a design goal and listed in docs/design/hero-splash-implementation.md.
 */

type HostRole = "solo" | "team";

const ROLE_CONTENT: Record<
  HostRole,
  { heading: string; points: [string, string, string] }
> = {
  solo: {
    heading: "اولین دورهمی‌ات را از همین‌جا شروع کن.",
    points: [
      "خودت و تجربه‌های قبلی‌ات را معرفی کن.",
      "نوع برنامه و تعداد مهمان‌ها را مشخص کن.",
      "زمان و جزئیات برنامه را با مهمان‌ها هماهنگ کن.",
    ],
  },
  team: {
    heading: "برنامه‌های تیمت را با یک نام برگزار کن.",
    points: [
      "چند میزبان را در یک حساب تیمی مدیریت کن.",
      "سابقه و کیفیت برنامه‌های تیم را به مهمان‌ها نشان بده.",
      "برنامه‌های تبلیغاتی را با برچسب «تبلیغ» معرفی کن.",
    ],
  },
};

const TRUST_ITEMS = [
  {
    title: "منبع اطلاعات",
    text: "برای اطلاعات حساس، منبع و زمان آخرین بررسی را می‌بینی.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 3H5v18h14V8z M14 3v5h5M8 12h5m-5 4h3m3 0 1.6 1.6L19 14" />
      </svg>
    ),
  },
  {
    title: "حریم خصوصی",
    text: "حضورت در برنامه‌ها عمومی نیست. اینجا فید عمومی و دنبال‌کننده‌ای وجود ندارد.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="10" width="14" height="11" rx="3" />
        <path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" />
      </svg>
    ),
  },
  {
    title: "دلیل هر پیشنهاد",
    text: "هوش مصنوعی دلیل پیشنهادش را توضیح می‌دهد و محدودیت‌های قطعی‌ات را رعایت می‌کند.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6zM20 2v4m-2-2h4" />
      </svg>
    ),
  },
  {
    title: "دسترسی آسان",
    text: "صفحه‌ها برای خواندن از راست به چپ و استفاده با اینترنت ضعیف طراحی شده‌اند.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 20h18M5 16v-2m5 2v-6m5 6V6m5 10V3" />
      </svg>
    ),
  },
];

export function HostTrust() {
  const [role, setRole] = useState<HostRole>("solo");
  const content = ROLE_CONTENT[role];

  return (
    <>
      <div className="lp-host2__top">
        <div className="lp-host2__copy">
          <Reveal className="lp-section-head">
            <span className="lp-eyebrow">میزبانی در پلن‌چیه؟</span>
            <h2 id="host-title" className="lp-title">
              تو میزبان باش
            </h2>
            <p className="lp-lead">
              از یک دورهمی کوچک تا چند کارگاه هم‌زمان، مهمان‌ها پیش از انتخاب می‌بینند
              چه کسی میزبان است و برنامه چقدر ظرفیت دارد.
            </p>
          </Reveal>

          <fieldset className="lp-host2__field">
            <legend className="lp-host2__legend">شیوه‌ی میزبانی را انتخاب کن</legend>
            <div className="lp-host2__choice">
              <input
                type="radio"
                name="lp-host-role"
                id="lp-host-solo"
                checked={role === "solo"}
                onChange={() => setRole("solo")}
                aria-controls="lp-host-role-info"
              />
              <label htmlFor="lp-host-solo">میزبان فردی</label>
              <input
                type="radio"
                name="lp-host-role"
                id="lp-host-team"
                checked={role === "team"}
                onChange={() => setRole("team")}
                aria-controls="lp-host-role-info"
              />
              <label htmlFor="lp-host-team">تیم و آژانس</label>
            </div>

            <div aria-live="polite" aria-atomic="true">
              <div className="lp-host2__panel" id="lp-host-role-info">
                <h3>{content.heading}</h3>
                <ul>
                  {content.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            </div>
          </fieldset>
        </div>

        <Reveal className="lp-host2__figure" delay={120}>
          <Image
            src="/brand/host/hosting.webp"
            alt="میزبان و مهمان‌ها در کارگاه سفالگری، کنار شخصیت پلن‌چیه"
            width={1536}
            height={1024}
            sizes="(max-width: 760px) 92vw, (max-width: 920px) 46vw, 560px"
            loading="lazy"
            decoding="async"
          />
        </Reveal>
      </div>

      <section className="lp-trust2" id="trust" aria-labelledby="lp-trust2-title">
        <Reveal>
          <h2 id="lp-trust2-title" className="lp-title">
            اعتماد از همین‌جا شروع می‌شود
          </h2>
        </Reveal>
        <div className="lp-trust2__principles">
          {TRUST_ITEMS.map((item, i) => (
            <Reveal key={item.title} className="lp-trust2__item" delay={i * 60}>
              <span className="lp-trust2__icon">{item.icon}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
