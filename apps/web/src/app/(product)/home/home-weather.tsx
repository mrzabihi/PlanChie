"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WEATHER_DESTINATIONS, type WeatherDest } from "@planchie/core/weather";
import { IconArrowLeft, IconPin } from "@/components/ui/icons";
import { WeatherIcon } from "./weather-icons";

/**
 * «هوای مقصدها» — the destination weather rail (Map §4 entry-point).
 *
 * City list + coordinates are well-known geographic facts (core catalog). The
 * weather VALUES are fetched live from Open-Meteo through `/api/weather`, which
 * answers honestly (`ok:false`) on failure — this component NEVER invents a
 * temperature. Every state is real: loading skeleton, success, partial (some
 * cities failed), stale (cached data whose refresh failed), offline, empty and
 * error. A successful reading is cached in localStorage so a later failure can
 * still show the last-known value, clearly labelled as not refreshed.
 */

const RADIUS_KM = 20;
const CACHE_KEY = "planchie.weather.v1";
const FRESH_MS = 5 * 60_000;

interface WeatherOk {
  ok: true;
  dest: string;
  cityFa: string;
  regionFa: string;
  temperatureC: number;
  apparentC: number;
  windKmh: number;
  conditionFa: string;
  weatherCode: number;
  highC: number | null;
  lowC: number | null;
  checkedAt: string;
}

interface WeatherErr {
  ok: false;
  dest: string;
  code: string;
  message_fa: string;
}

type Cached = { data: WeatherOk; fetchedAt: number };

type DestState =
  | { status: "loading" }
  | { status: "success"; data: WeatherOk; fetchedAt: number }
  | { status: "stale"; data: WeatherOk; fetchedAt: number }
  | { status: "error"; message: string };

function readCache(): Record<string, Cached> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Cached>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(map: Record<string, Cached>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch {
    /* storage full / disabled — caching is best-effort, never fatal */
  }
}

function fa(n: number): string {
  return n.toLocaleString("fa-IR");
}

function timeFa(iso: string | number): string {
  const d = typeof iso === "number" ? new Date(iso) : new Date(iso);
  return d.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

export function HomeWeather() {
  const [states, setStates] = useState<Record<string, DestState>>(() =>
    Object.fromEntries(WEATHER_DESTINATIONS.map((d) => [d.id, { status: "loading" } as DestState])),
  );
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  const railRef = useRef<HTMLDivElement | null>(null);
  const rtlSignRef = useRef<number | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startScroll: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScroll: 0,
    moved: false,
  });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const load = useCallback(async (force: boolean) => {
    const cache = readCache();
    const now = Date.now();

    // Seed from cache immediately (stale-while-revalidate) so a returning
    // visitor sees last-known values without a skeleton flash.
    setStates((prev) => {
      const next = { ...prev };
      for (const d of WEATHER_DESTINATIONS) {
        const hit = cache[d.id];
        if (hit && next[d.id]?.status === "loading") {
          next[d.id] = { status: "stale", data: hit.data, fetchedAt: hit.fetchedAt };
        }
      }
      return next;
    });

    const targets = WEATHER_DESTINATIONS.filter((d) => {
      if (force) return true;
      const hit = cache[d.id];
      return !hit || now - hit.fetchedAt > FRESH_MS;
    });
    if (targets.length === 0) {
      setRefreshing(false);
      return;
    }

    setRefreshing(true);
    const results = await Promise.allSettled(
      targets.map(async (d) => {
        const res = await fetch(`/api/weather?dest=${encodeURIComponent(d.id)}`, { cache: "no-store" });
        const body = (await res.json()) as WeatherOk | WeatherErr;
        return { d, body };
      }),
    );

    const nextCache = readCache();
    let newest = 0;
    setStates((prev) => {
      const next = { ...prev };
      results.forEach((r, i) => {
        const d = targets[i]!;
        if (r.status === "fulfilled" && r.value.body.ok) {
          const data = r.value.body;
          const fetchedAt = Date.now();
          next[d.id] = { status: "success", data, fetchedAt };
          nextCache[d.id] = { data, fetchedAt };
          if (fetchedAt > newest) newest = fetchedAt;
        } else {
          const message =
            r.status === "fulfilled" && !r.value.body.ok
              ? r.value.body.message_fa
              : "دریافت هوا ممکن نشد";
          const hit = nextCache[d.id];
          next[d.id] = hit
            ? { status: "stale", data: hit.data, fetchedAt: hit.fetchedAt }
            : { status: "error", message };
        }
      });
      return next;
    });
    writeCache(nextCache);
    if (newest > 0) setLastUpdated(newest);
    setRefreshing(false);
  }, []);

  // Initial load + online/offline awareness.
  useEffect(() => {
    setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    void load(false);
    const onOnline = () => {
      setOffline(false);
      void load(false);
    };
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [load]);

  // ── RTL scroll helpers ────────────────────────────────────────────────
  const detectSign = useCallback((el: HTMLElement): number => {
    if (rtlSignRef.current !== null) return rtlSignRef.current;
    if (getComputedStyle(el).direction !== "rtl") {
      rtlSignRef.current = 1;
      return 1;
    }
    const prev = el.scrollLeft;
    el.scrollLeft = -1;
    const negative = el.scrollLeft < 0;
    el.scrollLeft = prev;
    rtlSignRef.current = negative ? -1 : 1;
    return rtlSignRef.current;
  }, []);

  const updateEdges = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    // Distance from the START of the rail (0 at start, max at end), correct
    // for both the RTL "negative" scroll model and plain LTR.
    const sign = detectSign(el);
    const fromStart = sign === -1 ? -el.scrollLeft : el.scrollLeft;
    const tol = 4;
    setCanPrev(fromStart > tol);
    setCanNext(fromStart < max - tol);
  }, [detectSign]);

  const step = useCallback(() => {
    const el = railRef.current;
    if (!el) return 280;
    const card = el.querySelector<HTMLElement>(".weather__card");
    const gap = 12;
    return (card?.offsetWidth ?? 260) + gap;
  }, []);

  const scrollByCards = useCallback(
    (dir: 1 | -1) => {
      const el = railRef.current;
      if (!el) return;
      const sign = detectSign(el);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollBy({ left: sign * dir * step(), behavior: reduce ? "auto" : "smooth" });
    },
    [detectSign, step],
  );

  // Wheel: vertical wheel over the rail becomes horizontal scroll, but only
  // while the rail can still move in that direction (otherwise the page scrolls).
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // native horizontal
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      const pos = Math.abs(el.scrollLeft);
      const forward = e.deltaY > 0;
      const atEnd = pos >= max - 1;
      const atStart = pos <= 1;
      if ((forward && atEnd) || (!forward && atStart)) return;
      e.preventDefault();
      const sign = detectSign(el);
      el.scrollBy({ left: sign * e.deltaY });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [detectSign]);

  // Mouse drag (pointer events). Touch swipe is native via overflow-x.
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return; // let native touch scrolling work
    const el = railRef.current;
    if (!el) return;
    dragRef.current = { active: true, startX: e.clientX, startScroll: el.scrollLeft, moved: false };
    el.classList.add("is-dragging");
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const el = railRef.current;
    const d = dragRef.current;
    if (!el || !d.active) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    el.scrollLeft = d.startScroll - dx;
  };
  const endDrag = () => {
    const el = railRef.current;
    dragRef.current.active = false;
    el?.classList.remove("is-dragging");
  };
  // Suppress the click that follows a drag so a CTA is not triggered by accident.
  const onClickCapture = (e: React.MouseEvent) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  useEffect(() => {
    updateEdges();
  }, [states, updateEdges]);

  // ── Derived view state ────────────────────────────────────────────────
  const list = useMemo(() => WEATHER_DESTINATIONS.map((d) => ({ dest: d, state: states[d.id]! })), [states]);
  const allLoading = list.every((x) => x.state.status === "loading");
  const allFailed = list.every((x) => x.state.status === "error");
  const anyStale = list.some((x) => x.state.status === "stale");
  const anyError = list.some((x) => x.state.status === "error");

  return (
    <section className="weather" aria-labelledby="weather-title">
      <div className="sec-head">
        <div>
          <span className="eyebrow">مقصد</span>
          <h2 id="weather-title" className="sec-head__title">
            هوای مقصدها
          </h2>
          <p className="sec-head__lead">از تهران تا جزیره؛ ببین کجا بروی و آن‌جا چه خبر است</p>
        </div>
        <div className="weather__meta">
          {lastUpdated && !offline && (
            <span className="weather__updated">آخرین به‌روزرسانی {timeFa(lastUpdated)}</span>
          )}
          {offline && <span className="weather__updated weather__updated--offline">آفلاین</span>}
          <button
            type="button"
            className="weather__refresh"
            onClick={() => void load(true)}
            disabled={refreshing || offline}
            aria-label="به‌روزرسانی هوا"
          >
            {refreshing ? "در حال به‌روزرسانی…" : "به‌روزرسانی"}
          </button>
        </div>
      </div>

      {allLoading ? (
        <WeatherSkeleton />
      ) : allFailed ? (
        <div className="weather__state" role="alert">
          <p className="weather__state-title">هوا در دسترس نیست</p>
          <p className="weather__state-text">
            {offline
              ? "اتصال اینترنت قطع است؛ پس از وصل شدن دوباره تلاش کن"
              : "الان نتوانستیم هوا را بگیریم؛ کمی بعد دوباره سر بزن"}
          </p>
          <button type="button" className="btn btn--sm" onClick={() => void load(true)} disabled={offline}>
            تلاش دوباره
          </button>
        </div>
      ) : (
        <>
          {(anyStale || anyError) && (
            <p className="weather__note" role="note">
              {offline
                ? "آفلاین هستی؛ آخرین دادهٔ ذخیره‌شده نمایش داده می‌شود"
                : anyStale
                  ? "برخی شهرها به‌روزرسانی نشدند؛ آخرین دادهٔ ذخیره‌شده نمایش داده می‌شود"
                  : "هوای برخی شهرها در دسترس نیست"}
            </p>
          )}

          <div className="weather__railwrap">
            <button
              type="button"
              className="weather__nav weather__nav--prev"
              onClick={() => scrollByCards(-1)}
              disabled={!canPrev}
              aria-label="مقصدهای قبلی"
            >
              <IconArrowLeft size={18} className="weather__nav-icon--flip" />
            </button>

            <div
              ref={railRef}
              className="weather__rail"
              role="list"
              aria-label="مقصدهای آب‌وهوا"
              onScroll={updateEdges}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
              onClickCapture={onClickCapture}
            >
              {list.map(({ dest, state }) => (
                <WeatherCard key={dest.id} dest={dest} state={state} />
              ))}
            </div>

            <button
              type="button"
              className="weather__nav weather__nav--next"
              onClick={() => scrollByCards(1)}
              disabled={!canNext}
              aria-label="مقصدهای بعدی"
            >
              <IconArrowLeft size={18} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function WeatherCard({ dest, state }: { dest: WeatherDest; state: DestState }) {
  const href = `/discover?lat=${dest.lat}&lng=${dest.lng}&radiusKm=${RADIUS_KM}`;
  const sticker = `/assets/illustrations/destinations/${dest.id}.webp`;

  return (
    <article className="weather__card" role="listitem" aria-label={dest.cityFa}>
      <div className="weather__media">
        {/* Decorative: the city name is already in text below. */}
        <img src={sticker} alt="" aria-hidden="true" width={64} height={64} loading="lazy" decoding="async" />
      </div>

      <div className="weather__head">
        <span className="weather__city">
          <IconPin size={13} />
          {dest.cityFa}
        </span>
        <span className="weather__region">{dest.regionFa}</span>
      </div>

      {state.status === "loading" ? (
        <div className="weather__body weather__body--loading" aria-hidden="true">
          <span className="weather__skel weather__skel--temp" />
          <span className="weather__skel weather__skel--line" />
        </div>
      ) : state.status === "error" ? (
        <div className="weather__body">
          <p className="weather__err">{state.message}</p>
        </div>
      ) : (
        <div className="weather__body">
          <div className="weather__temp">
            <WeatherIcon code={state.data.weatherCode} size={30} />
            <span className="weather__deg">{fa(state.data.temperatureC)}°</span>
          </div>
          <p className="weather__cond">{state.data.conditionFa}</p>
          {(state.data.highC !== null || state.data.lowC !== null) && (
            <p className="weather__range">
              {state.data.highC !== null && <>بیشینه {fa(state.data.highC)}°</>}
              {state.data.highC !== null && state.data.lowC !== null && " · "}
              {state.data.lowC !== null && <>کمینه {fa(state.data.lowC)}°</>}
            </p>
          )}
          {state.status === "stale" && (
            <p className="weather__stale">به‌روزرسانی نشده · {timeFa(state.fetchedAt)}</p>
          )}
        </div>
      )}

      <a className="weather__cta" href={href}>
        پلن‌های اینجا
        <IconArrowLeft size={15} />
      </a>
    </article>
  );
}

function WeatherSkeleton() {
  return (
    <div className="weather__railwrap" aria-hidden="true">
      <div className="weather__rail weather__rail--skeleton">
        {WEATHER_DESTINATIONS.map((d) => (
          <div key={d.id} className="weather__card weather__card--skeleton">
            <span className="weather__skel weather__skel--media" />
            <span className="weather__skel weather__skel--title" />
            <span className="weather__skel weather__skel--temp" />
            <span className="weather__skel weather__skel--line" />
          </div>
        ))}
      </div>
    </div>
  );
}
