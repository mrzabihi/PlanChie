"use client";

import { useMemo, useState } from "react";
import { getStamp } from "@planchie/core/passport/catalog";
import { buildPassportRecords } from "@/lib/passport/records";
import type { PassportBookData } from "@/lib/passport/book-types";

/**
 * PS08 — «حتی در خرابی جلوه گرافیکی به سوابق دسترسی داشته باشم».
 *
 * A plain, keyboard-first list view of the same passport records. It needs no
 * animation, no SVG template and no page-turn machinery, so it still works
 * when motion is off or the booklet fails to render. Same data, same actions
 * (open the related plan, share the experience), plus a text filter and a
 * year filter.
 */
export function PassportRecordsList({ data }: { data: PassportBookData }) {
  const records = useMemo(() => buildPassportRecords(data), [data]);
  const [query, setQuery] = useState("");
  const [year, setYear] = useState<string>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      const y = r.date.match(/\d{4}/)?.[0];
      if (y) set.add(y);
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (year !== "all") {
        const y = r.date.match(/\d{4}/)?.[0];
        if (y !== year) return false;
      }
      if (!q) return true;
      const name = getStamp(r.stampId)?.nameFa ?? r.stampId;
      return (
        name.toLowerCase().includes(q) ||
        r.serial.toLowerCase().includes(q) ||
        (r.city ?? "").toLowerCase().includes(q) ||
        r.date.toLowerCase().includes(q)
      );
    });
  }, [records, query, year]);

  if (records.length === 0) {
    return (
      <div className="passport-records passport-records--empty" role="status">
        <p className="passport-records__empty">هنوز سابقه‌ای ثبت نشده است</p>
      </div>
    );
  }

  return (
    <section className="passport-records" aria-labelledby="passport-records-title">
      <h3 id="passport-records-title" className="passport-records__title">
        نمای فهرستی سوابق
      </h3>

      <div className="passport-records__filters">
        <label className="passport-records__field">
          <span>جست‌وجو در سوابق</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="نام مُهر، سریال یا شهر"
          />
        </label>
        <label className="passport-records__field">
          <span>سال</span>
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="all">همهٔ سال‌ها</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="passport-records__empty" role="status">
          با این فیلترها سابقه‌ای پیدا نشد
        </p>
      ) : (
        <ul className="passport-records__list">
          {filtered.map((r) => {
            const name = getStamp(r.stampId)?.nameFa ?? r.stampId;
            const open = openId === r.stampId;
            return (
              <li key={r.stampId} className="passport-records__item">
                <button
                  type="button"
                  className="passport-records__row"
                  aria-expanded={open}
                  aria-controls={`record-${r.stampId}`}
                  onClick={() => setOpenId(open ? null : r.stampId)}
                >
                  <span className="passport-records__name">{name}</span>
                  <span className="passport-records__meta">
                    {[r.date, r.city].filter(Boolean).join(" · ")}
                  </span>
                  <span className="passport-records__serial" dir="ltr">
                    NO. {r.serial}
                  </span>
                </button>

                {open ? (
                  <div id={`record-${r.stampId}`} className="passport-records__detail">
                    <dl className="passport-records__dl">
                      <div>
                        <dt>تاریخ دریافت</dt>
                        <dd>{r.date}</dd>
                      </div>
                      <div>
                        <dt>سریال</dt>
                        <dd dir="ltr">NO. {r.serial}</dd>
                      </div>
                      {r.city ? (
                        <div>
                          <dt>مکان</dt>
                          <dd>{r.city}</dd>
                        </div>
                      ) : null}
                      <div>
                        <dt>صفحه</dt>
                        <dd>صفحهٔ {r.pageNo}</dd>
                      </div>
                    </dl>
                    <div className="passport-records__actions">
                      {r.planId ? (
                        <>
                          <a href={`/plans/${r.planId}`} className="btn btn--ghost btn--sm">
                            مشاهدهٔ پلن
                          </a>
                          <a
                            href={`/passport/story/${r.planId}`}
                            className="btn btn--soft btn--sm"
                          >
                            اشتراک‌گذاری تجربه
                          </a>
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
