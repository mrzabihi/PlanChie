"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import Image from "next/image";
import type { DiscoveryFilters } from "@planchie/core";
import type {
  SpinRevealResponse,
  SpinStartResponse,
  WheelAvailability,
  WheelResultPayload,
} from "@planchie/core/discovery/surprise-wheel/types";
import {
  IconArrowLeft,
  IconCalendar,
  IconCoins,
  IconFriends,
  IconRotate,
} from "@/components/ui/icons";
import { artFor, faTime } from "@/components/discover/rail-card";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";

/**
 * «غافلگیرم کن» — the real interactive weighted-random wheel.
 *
 * The server is the sole selector: the browser sends only the frozen filters
 * and an Idempotency-Key, never a winner type/weight/value/id. The animation
 * runs for a fixed 5000ms in parallel with the request; the visual angle has
 * NO role in prize selection. The result is revealed only after the server's
 * `revealAt` (5s from request acceptance).
 */

const ANIMATION_MS = 5000;

type Phase = "idle" | "spinning" | "waiting" | "result" | "error";

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function filtersToBody(filters: DiscoveryFilters): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const keys = [
    "when",
    "date",
    "hour",
    "tz",
    "destination",
    "lat",
    "lng",
    "radiusKm",
    "world",
    "deliveryMode",
    "price",
    "freeOnly",
    "q",
    "city",
    "scope",
    "from",
    "to",
  ] as const;
  for (const k of keys) {
    const v = (filters as Record<string, unknown>)[k];
    if (v !== undefined && v !== null) body[k] = v;
  }
  if (filters.kinds && filters.kinds.length > 0) body.kinds = filters.kinds;
  if (filters.interests && filters.interests.length > 0) body.interests = filters.interests;
  return body;
}

/** The wheel face — SVG segments, only this layer rotates. */
function WheelFace({
  size = 168,
  faceRef,
}: {
  size?: number;
  faceRef?: RefObject<SVGGElement | null>;
}) {
  const r = 100;
  const cx = 110;
  const cy = 110;
  // 6 segments, alternating brand tokens (cream / muted gold / honey / earth).
  const colors = [
    "var(--cream-100)",
    "var(--gold-500)",
    "var(--sand-300)",
    "var(--gold-600)",
    "var(--cream-50)",
    "var(--earth-700)",
  ];
  const seg = 360 / 6;
  const polar = (deg: number, radius: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };
  const paths = colors.map((color, i) => {
    const a0 = i * seg;
    const a1 = (i + 1) * seg;
    const p0 = polar(a0, r);
    const p1 = polar(a1, r);
    const large = seg > 180 ? 1 : 0;
    return (
      <path
        key={i}
        d={`M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y} Z`}
        fill={color}
        stroke="var(--color-bg-elevated)"
        strokeWidth="2"
      />
    );
  });
  // Real project icons at three segment centres (plan / friends / gift).
  const iconAngles = [30, 150, 270];
  return (
    <svg
      viewBox="0 0 220 220"
      width={size}
      height={size}
      className="wheel__svg"
      aria-hidden="true"
    >
      <g className="wheel__face" ref={faceRef}>
        {paths}
        {iconAngles.map((angle, i) => {
          const p = polar(angle, 66);
          return (
            <g key={angle} transform={`translate(${p.x - 12} ${p.y - 12})`} className="wheel__icon">
              {i === 0 && <IconCalendar size={24} />}
              {i === 1 && <IconFriends size={24} />}
              {i === 2 && <IconCoins size={24} />}
            </g>
          );
        })}
      </g>
      <circle cx={cx} cy={cy} r="14" fill="var(--color-bg-elevated)" stroke="var(--gold-500)" strokeWidth="3" />
      <circle cx={cx} cy={cy} r="5" fill="var(--gold-500)" />
    </svg>
  );
}

/** Fixed pointer at 12 o'clock — never rotates. */
function WheelPointer() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" className="wheel__pointer" aria-hidden="true">
      <path d="M12 2 L20 14 L12 11 L4 14 Z" fill="var(--gold-500)" stroke="var(--color-bg-elevated)" strokeWidth="1.5" />
    </svg>
  );
}

function ResultCard({
  result,
  tz,
  onAgain,
  canAgain,
  onClose,
}: {
  result: WheelResultPayload;
  tz: string;
  onAgain: () => void;
  canAgain: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (result.type === "plan") {
    const plan = result.plan;
    const time = faTime(plan.startsAt, tz);
    return (
      <div className="wheel-result" role="status">
        <span className="wheel-result__badge">
          <IconRotate size={15} />
          پیشنهاد گردونه
        </span>
        <div className="wheel-result__plan">
          <span className="wheel-result__art">
            <Image src={artFor(plan, 0)} alt="" width={1536} height={1024} sizes="(max-width: 760px) 88vw, 420px" />
          </span>
          <div className="wheel-result__body">
            <h3 className="wheel-result__title">{plan.title}</h3>
            <p className="wheel-result__reason">{result.reason_fa}</p>
            <span className="wheel-result__meta">
              {time && <span>{time}</span>}
              {plan.venue.city && <span>{plan.venue.city}</span>}
              <span>{plan.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
            </span>
          </div>
        </div>
        <div className="wheel-result__actions">
          <Link href={`/plans/${plan.id}`} className="btn btn--primary btn--sm" onClick={onClose}>
            مشاهدهٔ پلن
            <IconArrowLeft size={15} />
          </Link>
          {canAgain && (
            <button type="button" className="btn btn--soft btn--sm" onClick={onAgain}>
              دوباره بچرخون
            </button>
          )}
        </div>
      </div>
    );
  }

  if (result.type === "group") {
    const group = result.group;
    return (
      <div className="wheel-result" role="status">
        <span className="wheel-result__badge">
          <IconFriends size={15} />
          گروه پیشنهادی
        </span>
        <div className="wheel-result__group">
          <span className="wheel-result__group-art">
            <IconFriends size={30} />
          </span>
          <div className="wheel-result__body">
            <h3 className="wheel-result__title">{group.name}</h3>
            <p className="wheel-result__reason">{result.reason_fa}</p>
            <span className="wheel-result__meta">
              <span>{group.joinPolicy === "open" ? "عضویت آزاد" : group.joinPolicy === "approval" ? "با تأیید" : "دعوتی"}</span>
              <span>{group.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
            </span>
          </div>
        </div>
        <div className="wheel-result__actions">
          <Link href={`/groups?group=${encodeURIComponent(group.id)}`} className="btn btn--primary btn--sm" onClick={onClose}>
            مشاهدهٔ گروه
            <IconArrowLeft size={15} />
          </Link>
          {canAgain && (
            <button type="button" className="btn btn--soft btn--sm" onClick={onAgain}>
              دوباره بچرخون
            </button>
          )}
        </div>
      </div>
    );
  }

  // Gift
  const gift = result.gift;
  const valueLabel =
    gift.kind === "percent" ? `${gift.value}٪` : `${gift.value.toLocaleString("fa-IR")} تومان`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(gift.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="wheel-result" role="status">
      <span className="wheel-result__badge">
        <IconCoins size={15} />
        یه هدیه برات داریم!
      </span>
      <div className="wheel-result__gift">
        <h3 className="wheel-result__title">{gift.title}</h3>
        <p className="wheel-result__value">{valueLabel}</p>
        <p className="wheel-result__reason">{result.reason_fa}</p>
        <div className="wheel-result__code">
          <code>{gift.code}</code>
          <button type="button" className="btn btn--soft btn--sm" onClick={copy}>
            {copied ? "کپی شد" : "کپی کد"}
          </button>
        </div>
        {gift.minPurchase > 0 && (
          <p className="wheel-result__note">حداقل خرید: {gift.minPurchase.toLocaleString("fa-IR")} تومان</p>
        )}
        {gift.expiresAt && (
          <p className="wheel-result__note">اعتبار تا: {faTime(gift.expiresAt, tz)}</p>
        )}
      </div>
      <div className="wheel-result__actions">
        <Link href="/plans" className="btn btn--primary btn--sm" onClick={onClose}>
          استفاده از هدیه
          <IconArrowLeft size={15} />
        </Link>
        {canAgain && (
          <button type="button" className="btn btn--soft btn--sm" onClick={onAgain}>
            دوباره بچرخون
          </button>
        )}
      </div>
    </div>
  );
}

export function SurpriseWheel({
  filters,
  tz,
}: {
  filters: DiscoveryFilters;
  tz: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [availability, setAvailability] = useState<WheelAvailability | null>(null);
  const [result, setResult] = useState<SpinRevealResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHow, setShowHow] = useState(false);
  const [hasLast, setHasLast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const faceRef = useRef<SVGGElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const spinIdRef = useRef<string | null>(null);
  const animDoneRef = useRef(false);
  const animStartedRef = useRef(false);
  const responseRef = useRef<SpinStartResponse | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Light availability check on mount / filter change.
  useEffect(() => {
    let cancelled = false;
    const sp = new URLSearchParams();
    const body = filtersToBody(filters);
    for (const [k, v] of Object.entries(body)) {
      if (Array.isArray(v)) for (const x of v) sp.append(k, String(x));
      else sp.set(k, String(v));
    }
    fetch(`/api/discover/surprise/availability?${sp.toString()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((a: WheelAvailability | null) => {
        if (!cancelled && a) setAvailability(a);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filters]);

  // Last-result recovery for refresh / multiple tabs.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/discover/surprise/last", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { result: SpinRevealResponse | null } | null) => {
        if (!cancelled && d?.result?.status === "revealed") setHasLast(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const closeDialog = useCallback(() => {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    setPhase("idle");
    setResult(null);
    setError(null);
    setShowHow(false);
    // Return focus to the trigger.
    setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  // Escape always closes.
  useEffect(() => {
    if (phase === "idle") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDialog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, closeDialog]);

  const maybeReveal = useCallback(() => {
    if (!animDoneRef.current) return;
    const start = responseRef.current;
    if (!start) return;
    // Wait until the server's revealAt has passed.
    const wait = Math.max(0, Date.parse(start.revealAt) - Date.now());
    const go = () => {
      fetch(`/api/discover/surprise/spins/${start.spinId}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: SpinRevealResponse | null) => {
          if (!d) {
            setError("دریافت نتیجه ناموفق بود");
            setPhase("error");
            return;
          }
          if (d.status === "pending") {
            pollTimerRef.current = setTimeout(go, 300);
            return;
          }
          setResult(d);
          setPhase("result");
          trackDiscoveryEvent("detail_opened", { origin: "/discover-surprise" });
        })
        .catch(() => {
          setError("دریافت نتیجه ناموفق بود");
          setPhase("error");
        });
    };
    pollTimerRef.current = setTimeout(go, wait);
  }, []);

  const runAnimation = useCallback(() => {
    const face = faceRef.current;
    if (!face) return;
    animDoneRef.current = false;
    if (reducedMotion) {
      // Gentle colour/text change instead of motion.
      const t = setTimeout(() => {
        animDoneRef.current = true;
        maybeReveal();
      }, ANIMATION_MS);
      pollTimerRef.current = t;
      return;
    }
    // 0–0.6s accelerate, 0.6–3.5s smooth spin, 3.5–5s decelerate to stop.
    const finalAngle = 5 * 360 + 137; // arbitrary — visual angle has no role
    const anim = face.animate(
      [
        { transform: "rotate(0deg)", easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
        { transform: "rotate(540deg)", offset: 0.12, easing: "linear" },
        { transform: "rotate(1620deg)", offset: 0.7, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        { transform: `rotate(${finalAngle}deg)` },
      ],
      { duration: ANIMATION_MS, fill: "forwards" },
    );
    anim.onfinish = () => {
      animDoneRef.current = true;
      maybeReveal();
    };
  }, [reducedMotion, maybeReveal]);

  // The dialog (and its SVG face) mounts only after `phase` becomes "spinning",
  // so the animation must start from an effect, not synchronously in the click.
  useEffect(() => {
    if (phase !== "spinning" || animStartedRef.current) return;
    if (!faceRef.current) return;
    animStartedRef.current = true;
    runAnimation();
  }, [phase, runAnimation]);

  const startSpin = useCallback(() => {
    setError(null);
    setResult(null);
    setPhase("spinning");
    animDoneRef.current = false;
    animStartedRef.current = false;
    responseRef.current = null;
    trackDiscoveryEvent("filter_applied", { origin: "/discover-surprise" });

    const key = newKey();

    fetch("/api/discover/surprise/spins", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify(filtersToBody(filters)),
    })
      .then(async (r) => {
        if (!r.ok) {
          const j = (await r.json().catch(() => null)) as { message_fa?: string } | null;
          throw new Error(j?.message_fa ?? "شروع چرخش ناموفق بود");
        }
        return (await r.json()) as SpinStartResponse;
      })
      .then((start) => {
        responseRef.current = start;
        spinIdRef.current = start.spinId;
        // If the animation already finished, reveal now (or wait for revealAt).
        if (animDoneRef.current) maybeReveal();
      })
      .catch((e: Error) => {
        setError(e.message || "شروع چرخش ناموفق بود");
        setPhase("error");
      });
  }, [filters, runAnimation, maybeReveal]);

  const openAndSpin = useCallback(() => {
    trackDiscoveryEvent("marker_selected", { origin: "/discover-surprise" });
    startSpin();
  }, [startSpin]);

  const viewLast = useCallback(() => {
    fetch("/api/discover/surprise/last", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { result: SpinRevealResponse | null } | null) => {
        if (d?.result) {
          setResult(d.result);
          setPhase("result");
        }
      })
      .catch(() => {});
  }, []);

  const canSpin = availability?.canSpin ?? true;
  const reason = availability?.reason_fa ?? null;

  return (
    <div className="surprise">
      {/* Ready state — ONE interactive target (card + button), no nested buttons. */}
      <button
        ref={triggerRef}
        type="button"
        className="wheel-card"
        onClick={openAndSpin}
        disabled={!canSpin}
        aria-label="غافلگیرم کن — بچرخون"
      >
        <span className="wheel-card__text">
          <strong className="wheel-card__title">غافلگیرم کن</strong>
          <small className="wheel-card__sub">مناسب خودت، ولی رندوم</small>
          <span className="wheel-card__btn">
            <IconRotate size={16} />
            بچرخون
          </span>
          {!canSpin && reason && <span className="wheel-card__reason">{reason}</span>}
        </span>
        <span className="wheel-card__wheel" aria-hidden="true">
          <WheelFace size={148} />
          <WheelPointer />
        </span>
      </button>

      <div className="wheel-card__links">
        <button
          type="button"
          className="wheel-card__how"
          onClick={() => setShowHow((v) => !v)}
          aria-expanded={showHow}
        >
          چطور انتخاب می‌شه؟
        </button>
        {hasLast && (
          <button type="button" className="wheel-card__how" onClick={viewLast}>
            مشاهدهٔ نتیجهٔ قبلی
          </button>
        )}
      </div>

      {showHow && (
        <p className="wheel-card__how-text" role="note">
          از بین گزینه‌های سازگار با فیلترهات، یکی تصادفی انتخاب می‌شه. بعضی پیشنهادها شانس نمایش
          بیشتری دارن.
        </p>
      )}

      {/* Dialog / bottom sheet */}
      {phase !== "idle" && (
        <div className="wheel-overlay" role="presentation" onClick={closeDialog}>
          <div
            ref={dialogRef}
            className="wheel-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="غافلگیرم کن"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="wheel-dialog__close" onClick={closeDialog} aria-label="بستن">
              ×
            </button>

            {(phase === "spinning" || phase === "waiting") && (
              <div className="wheel-stage">
                <div className="wheel-stage__wheel">
                  <WheelFace size={220} faceRef={faceRef} />
                  <WheelPointer />
                </div>
                <p className="wheel-stage__label" aria-live="polite">
                  {phase === "waiting" ? "در حال دریافت نتیجه…" : "در حال چرخاندن…"}
                </p>
                <p className="wheel-stage__sub">مناسب خودت، ولی رندوم</p>
              </div>
            )}

            {phase === "result" && result?.result && (
              <ResultCard
                result={result.result}
                tz={tz}
                onAgain={startSpin}
                canAgain={canSpin}
                onClose={closeDialog}
              />
            )}

            {phase === "result" && !result?.result && (
              <div className="wheel-stage">
                <p className="wheel-stage__label">{result?.failureReason ?? "نتیجه‌ای در دسترس نیست"}</p>
                <button type="button" className="btn btn--soft btn--sm" onClick={startSpin}>
                  دوباره بچرخون
                </button>
              </div>
            )}

            {phase === "error" && (
              <div className="wheel-stage">
                <p className="wheel-stage__label">{error ?? "خطایی رخ داد"}</p>
                <div className="wheel-result__actions">
                  <button type="button" className="btn btn--primary btn--sm" onClick={startSpin}>
                    دریافت دوبارهٔ همین نتیجه
                  </button>
                  <button type="button" className="btn btn--soft btn--sm" onClick={closeDialog}>
                    بستن
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
