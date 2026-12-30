"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import Image from "next/image";
import type { DiscoveryFilters } from "@planchie/core";
import type {
  SpinRevealResponse,
  SpinStartResponse,
  WheelAvailability,
  WheelDesign,
  WheelPlacement,
  WheelResultPayload,
} from "@planchie/core/discovery/surprise-wheel/types";
import {
  IconArrowLeft,
  IconCoins,
  IconFriends,
  IconRotate,
} from "@/components/ui/icons";
import { artFor, faTime } from "@/components/discover/rail-card";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";

/**
 * «غافلگیرم کن» — the real interactive weighted-random wheel (directive §7).
 *
 * One component, one server engine, one attempt state, two placement layouts:
 *   • home     — a featured card in the page flow (240–280px tall, Ø208–248)
 *   • discover — a compact card under the controls (168–200px, Ø144–176)
 *
 * The server is the sole selector: the browser sends only the frozen filters
 * and an Idempotency-Key, never a winner type/weight/value/id. The animation
 * runs for a fixed 5000ms in parallel with the request; the visual angle has
 * NO role in prize selection. The result is revealed only after the server's
 * `revealAt` (5s from request acceptance).
 *
 * `placement` is appearance + analytics only — attempts, gift caps and history
 * are shared server-side across both surfaces.
 */

const ANIMATION_MS = 5000;

type Phase = "idle" | "fetching" | "spinning" | "waiting" | "result" | "error";

/**
 * One pending spin shared by BOTH placements (directive §7.3 / T09): starting
 * on home and navigating to discover (or refreshing) resumes the SAME attempt
 * and the SAME result — never a second spin. The key is global, not per
 * placement, because attempts and history are shared server-side.
 */
const PENDING_KEY = "planchie-wheel-pending";
const LAST_KEY = "planchie-wheel-last";

interface PendingSpin {
  idempotencyKey: string;
  spinId: string | null;
  startedAt: number;
  revealAt: number;
}

function readPending(): PendingSpin | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<PendingSpin>;
    if (typeof p.idempotencyKey !== "string" || typeof p.startedAt !== "number") return null;
    // A pending spin older than 2 minutes is stale — never resume it.
    if (Date.now() - p.startedAt > 120_000) {
      sessionStorage.removeItem(PENDING_KEY);
      return null;
    }
    return {
      idempotencyKey: p.idempotencyKey,
      spinId: typeof p.spinId === "string" ? p.spinId : null,
      startedAt: p.startedAt,
      revealAt: typeof p.revealAt === "number" ? p.revealAt : p.startedAt + ANIMATION_MS,
    };
  } catch {
    return null;
  }
}

function writePending(p: PendingSpin): void {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable — the in-memory refs still work for this tab */
  }
}

function clearPending(): void {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Fire-and-forget wheel analytics (directive §7.3). The server dedupes both
 * events, so a refresh or a route change never counts the same view/spin twice.
 */
function trackWheelEvent(payload: Record<string, unknown>): void {
  try {
    void fetch("/api/discover/surprise/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* analytics must never break the wheel */
  }
}

/** A stable per-tab key so a re-render is not a new card impression. */
function cardViewKey(placement: WheelPlacement): string {
  try {
    const k = `planchie-wheel-view-${placement}`;
    const existing = sessionStorage.getItem(k);
    if (existing) return existing;
    const fresh = newKey();
    sessionStorage.setItem(k, fresh);
    return fresh;
  } catch {
    return newKey();
  }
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

/** The directive's wheel palette (compatible with the brandbook tokens). */
const WHEEL_PALETTE = {
  cream: "#FFF9EF",
  honey: "#D2A44B",
  champagne: "#F2DFB6",
  petrol: "#174D49",
  ink: "#26231E",
  white: "#FFFFFF",
} as const;

/**
 * The wheel face — SVG segments, only this layer rotates.
 *
 * Variant A (12 segments): illustrated vector motifs (compass, calendar, path,
 * camera, star, music, nature…). Variant B (8 segments): bolder icons.
 * Segments are decorative — they do NOT map to prizes or probabilities.
 */
function WheelFace({
  size = 168,
  design = "twelve",
  faceRef,
}: {
  size?: number;
  design?: WheelDesign;
  faceRef?: RefObject<SVGGElement | null>;
}) {
  const r = 100;
  const cx = 110;
  const cy = 110;
  const count = design === "twelve" ? 12 : 8;
  const seg = 360 / count;
  const colors = [
    WHEEL_PALETTE.cream,
    WHEEL_PALETTE.honey,
    WHEEL_PALETTE.champagne,
    WHEEL_PALETTE.petrol,
  ];
  const polar = (deg: number, radius: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };
  const paths = Array.from({ length: count }, (_, i) => {
    const a0 = i * seg;
    const a1 = (i + 1) * seg;
    const p0 = polar(a0, r);
    const p1 = polar(a1, r);
    const large = seg > 180 ? 1 : 0;
    const fill = colors[i % colors.length];
    return (
      <path
        key={i}
        d={`M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y} Z`}
        fill={fill}
        stroke={WHEEL_PALETTE.white}
        strokeWidth="1.5"
      />
    );
  });

  // Decorative vector motifs at segment centres. On the dark petrol segment
  // the motif is light; on light segments it is ink — never black-on-dark.
  const motifAngles = Array.from({ length: count }, (_, i) => i * seg + seg / 2);
  const motifSize = design === "twelve" ? 15 : 22;
  const motifRadius = design === "twelve" ? 68 : 64;

  return (
    <svg
      viewBox="0 0 220 220"
      width={size}
      height={size}
      className="wheel__svg"
      aria-hidden="true"
    >
      {/* Double outer rim */}
      <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={WHEEL_PALETTE.honey} strokeWidth="2" />
      <circle cx={cx} cy={cy} r={r + 2} fill="none" stroke={WHEEL_PALETTE.champagne} strokeWidth="1" />
      <g className="wheel__face" ref={faceRef}>
        {paths}
        {motifAngles.map((angle, i) => {
          const p = polar(angle, motifRadius);
          const onDark = i % colors.length === 3;
          const stroke = onDark ? WHEEL_PALETTE.cream : WHEEL_PALETTE.ink;
          return (
            <g
              key={angle}
              transform={`translate(${p.x - motifSize / 2} ${p.y - motifSize / 2})`}
              className="wheel__icon"
              stroke={stroke}
              fill="none"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {i % 6 === 0 && (
                // compass
                <>
                  <circle cx={motifSize / 2} cy={motifSize / 2} r={motifSize / 2 - 1} />
                  <path d={`M ${motifSize / 2} 3 L ${motifSize / 2 + 3} ${motifSize / 2} L ${motifSize / 2} ${motifSize - 3} L ${motifSize / 2 - 3} ${motifSize / 2} Z`} />
                </>
              )}
              {i % 6 === 1 && (
                // calendar
                <>
                  <rect x="2" y="4" width={motifSize - 4} height={motifSize - 6} rx="2" />
                  <path d={`M 2 8 H ${motifSize - 2} M 6 2 V 6 M ${motifSize - 6} 2 V 6`} />
                </>
              )}
              {i % 6 === 2 && (
                // path
                <path d={`M 3 ${motifSize - 3} C 8 4, ${motifSize - 8} ${motifSize - 4}, ${motifSize - 3} 3`} />
              )}
              {i % 6 === 3 && (
                // camera
                <>
                  <rect x="2" y="5" width={motifSize - 4} height={motifSize - 8} rx="2" />
                  <circle cx={motifSize / 2} cy={motifSize / 2 + 1} r="3" />
                </>
              )}
              {i % 6 === 4 && (
                // star
                <path d={`M ${motifSize / 2} 2 L ${motifSize / 2 + 3} ${motifSize / 2 - 2} L ${motifSize - 2} ${motifSize / 2} L ${motifSize / 2 + 3} ${motifSize / 2 + 2} L ${motifSize / 2} ${motifSize - 2} L ${motifSize / 2 - 3} ${motifSize / 2 + 2} L 2 ${motifSize / 2} L ${motifSize / 2 - 3} ${motifSize / 2 - 2} Z`} />
              )}
              {i % 6 === 5 && (
                // music / nature leaf
                <path d={`M 4 ${motifSize - 4} Q 4 4 ${motifSize - 4} 4 Q ${motifSize - 4} ${motifSize - 4} 4 ${motifSize - 4} Z`} />
              )}
            </g>
          );
        })}
      </g>
      {/* Centre hub with the brand mark */}
      <circle cx={cx} cy={cy} r="18" fill={WHEEL_PALETTE.white} stroke={WHEEL_PALETTE.honey} strokeWidth="3" />
      <circle cx={cx} cy={cy} r="6" fill={WHEEL_PALETTE.honey} />
    </svg>
  );
}

/** Fixed pointer at 12 o'clock — never rotates. */
function WheelPointer() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" className="wheel__pointer" aria-hidden="true">
      <path
        d="M12 2 L20 14 L12 11 L4 14 Z"
        fill={WHEEL_PALETTE.petrol}
        stroke={WHEEL_PALETTE.white}
        strokeWidth="1.5"
      />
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
          {plan.demo ? <span className="wheel-result__demo">نمونه</span> : null}
        </span>
        <div className="wheel-result__plan">
          <span className="wheel-result__art">
            <Image
              src={artFor(plan, 0)}
              alt=""
              width={1536}
              height={1024}
              sizes="(max-width: 760px) 88vw, 420px"
            />
          </span>
          <div className="wheel-result__body">
            <h3 className="wheel-result__title">{plan.title}</h3>
            <p className="wheel-result__reason">{result.reason_fa}</p>
            <span className="wheel-result__meta">
              {time && <span>{time}</span>}
              {plan.venue.city && <span>{plan.venue.city}</span>}
              <span>{plan.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
              {plan.capacity !== null ? (
                <span>
                  {plan.seatsTaken.toLocaleString("fa-IR")} / {plan.capacity.toLocaleString("fa-IR")}
                </span>
              ) : null}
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
          {group.demo ? <span className="wheel-result__demo">نمونه</span> : null}
        </span>
        <div className="wheel-result__group">
          <span className="wheel-result__group-art">
            <IconFriends size={30} />
          </span>
          <div className="wheel-result__body">
            <h3 className="wheel-result__title">{group.name}</h3>
            <p className="wheel-result__reason">{result.reason_fa}</p>
            <span className="wheel-result__meta">
              <span>
                {group.joinPolicy === "open"
                  ? "عضویت آزاد"
                  : group.joinPolicy === "approval"
                    ? "با تأیید"
                    : "دعوتی"}
              </span>
              <span>{group.priceModel === "free" ? "رایگان" : "پرداختی"}</span>
            </span>
          </div>
        </div>
        <div className="wheel-result__actions">
          <Link
            href={`/groups/${encodeURIComponent(group.handle)}`}
            className="btn btn--primary btn--sm"
            onClick={onClose}
          >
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
          <p className="wheel-result__note">
            حداقل خرید: {gift.minPurchase.toLocaleString("fa-IR")} تومان
          </p>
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
  placement = "discover",
}: {
  filters: DiscoveryFilters;
  tz: string;
  placement?: WheelPlacement;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [availability, setAvailability] = useState<WheelAvailability | null>(null);
  const [result, setResult] = useState<SpinRevealResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHow, setShowHow] = useState(false);
  const [hasLast, setHasLast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [offline, setOffline] = useState(false);

  const faceRef = useRef<SVGGElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const spinIdRef = useRef<string | null>(null);
  const animDoneRef = useRef(false);
  const animStartedRef = useRef(false);
  const responseRef = useRef<SpinStartResponse | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumedRef = useRef(false);

  const design: WheelDesign = availability?.design ?? "twelve";

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Offline detection — a distinct state (directive §7.2).
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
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
    sp.set("placement", placement);
    fetch(`/api/discover/surprise/availability?${sp.toString()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((a: WheelAvailability | null) => {
        if (!cancelled && a) setAvailability(a);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filters, placement]);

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

  // Card impression — deduped server-side per placement + per-tab key.
  useEffect(() => {
    trackWheelEvent({
      type: "card_view",
      placement,
      clientKey: cardViewKey(placement),
    });
  }, [placement]);

  // Resume a pending spin after a route change or refresh (T09). The same
  // idempotency key returns the SAME spin — never a second attempt.
  useEffect(() => {
    if (resumedRef.current) return;
    resumedRef.current = true;
    const pending = readPending();
    if (!pending) return;
    setPhase("spinning");
    animDoneRef.current = false;
    animStartedRef.current = false;
    fetch("/api/discover/surprise/spins", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": pending.idempotencyKey,
      },
      body: JSON.stringify({ ...filtersToBody(filters), placement }),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error("resume failed");
        return (await r.json()) as SpinStartResponse;
      })
      .then((start) => {
        responseRef.current = start;
        spinIdRef.current = start.spinId;
        const revealAt = Date.parse(start.revealAt) || pending.revealAt;
        const wait = Math.max(0, revealAt - Date.now());
        // The animation already ran (or was interrupted) — skip straight to
        // the reveal wait so the user sees the same result, not a new spin.
        pollTimerRef.current = setTimeout(() => {
          animDoneRef.current = true;
          maybeReveal();
        }, wait);
      })
      .catch(() => {
        clearPending();
        setPhase("idle");
      });
  }, []);

  const closeDialog = useCallback(() => {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    setPhase("idle");
    setResult(null);
    setError(null);
    setShowHow(false);
    setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  // A revealed result is remembered so a refresh can show it again (T10).
  useEffect(() => {
    if (phase !== "result" || !result?.result) return;
    try {
      sessionStorage.setItem(LAST_KEY, JSON.stringify(result));
    } catch {
      /* ignore */
    }
  }, [phase, result]);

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
            setPhase("waiting");
            pollTimerRef.current = setTimeout(go, 300);
            return;
          }
          clearPending();
          setResult(d);
          setPhase("result");
          trackWheelEvent({ type: "result_open", spinId: d.spinId });
          trackDiscoveryEvent("detail_opened", { origin: `/discover-surprise-${placement}` });
        })
        .catch(() => {
          setError("دریافت نتیجه ناموفق بود");
          setPhase("error");
        });
    };
    pollTimerRef.current = setTimeout(go, wait);
  }, [placement]);

  const runAnimation = useCallback(() => {
    const face = faceRef.current;
    if (!face) return;
    animDoneRef.current = false;
    if (reducedMotion) {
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
    trackDiscoveryEvent("filter_applied", { origin: `/discover-surprise-${placement}` });

    // Reuse the pending key when resuming the same attempt (T09); otherwise
    // mint a fresh one and persist it so a route change or refresh resumes it.
    const pending = readPending();
    const key = pending?.idempotencyKey ?? newKey();
    const startedAt = pending?.startedAt ?? Date.now();
    writePending({ idempotencyKey: key, spinId: pending?.spinId ?? null, startedAt, revealAt: startedAt + ANIMATION_MS });

    fetch("/api/discover/surprise/spins", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({ ...filtersToBody(filters), placement }),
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
        writePending({
          idempotencyKey: key,
          spinId: start.spinId,
          startedAt,
          revealAt: Date.parse(start.revealAt) || startedAt + ANIMATION_MS,
        });
        if (animDoneRef.current) maybeReveal();
      })
      .catch((e: Error) => {
        clearPending();
        setError(e.message || "شروع چرخش ناموفق بود");
        setPhase("error");
      });
  }, [filters, placement, maybeReveal]);

  const openAndSpin = useCallback(() => {
    trackDiscoveryEvent("marker_selected", { origin: `/discover-surprise-${placement}` });
    startSpin();
  }, [startSpin, placement]);

  const viewLast = useCallback(() => {
    fetch("/api/discover/surprise/last", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { result: SpinRevealResponse | null } | null) => {
        if (d?.result) {
          setResult(d.result);
          setPhase("result");
          return;
        }
        // Server has no last result (guest or expired) — fall back to the
        // last revealed result this tab saw, never to a fabricated one.
        try {
          const raw = sessionStorage.getItem(LAST_KEY);
          if (raw) {
            const cached = JSON.parse(raw) as SpinRevealResponse;
            if (cached?.result) {
              setResult(cached);
              setPhase("result");
            }
          }
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
  }, []);

  const canSpin = availability?.canSpin ?? true;
  const reason = availability?.reason_fa ?? null;
  const isHome = placement === "home";
  const isEmpty = availability?.status === "empty";

  return (
    <div className={`surprise surprise--${placement}`}>
      {/* Ready state — ONE interactive target (card + button), no nested buttons. */}
      <button
        ref={triggerRef}
        type="button"
        className={`wheel-card wheel-card--${placement}`}
        onClick={openAndSpin}
        disabled={!canSpin || offline}
        aria-label="غافلگیرم کن — بچرخون"
      >
        <span className="wheel-card__text">
          <strong className="wheel-card__title">غافلگیرم کن</strong>
          <small className="wheel-card__sub">مناسب خودت، ولی رندوم</small>
          <span className="wheel-card__btn">
            <IconRotate size={16} />
            بچرخون
          </span>
          {offline ? (
            <span className="wheel-card__reason">اتصال اینترنت برقرار نیست</span>
          ) : !canSpin && reason ? (
            <span className="wheel-card__reason">{reason}</span>
          ) : null}
        </span>
        <span className="wheel-card__wheel" aria-hidden="true">
          <WheelFace size={isHome ? 208 : 148} design={design} />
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

      {isEmpty && (
        <div className="wheel-empty" role="status">
          <p className="wheel-empty__title">فعلاً پیشنهادی با این فیلترها نداریم</p>
          <div className="wheel-empty__actions">
            <Link href="/discover" className="btn btn--primary btn--sm">
              تغییر فیلترها
            </Link>
            <Link href="/discover" className="btn btn--soft btn--sm">
              دیدن همه
            </Link>
          </div>
        </div>
      )}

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
            <button
              type="button"
              className="wheel-dialog__close"
              onClick={closeDialog}
              aria-label="بستن"
            >
              ×
            </button>

            {(phase === "spinning" || phase === "waiting") && (
              <div className="wheel-stage">
                <div className="wheel-stage__wheel">
                  <WheelFace size={300} design={design} faceRef={faceRef} />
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
                <p className="wheel-stage__label">
                  {result?.failureReason ?? "فعلاً پیشنهادی با این فیلترها نداریم"}
                </p>
                <div className="wheel-result__actions">
                  <Link href="/discover" className="btn btn--primary btn--sm" onClick={closeDialog}>
                    تغییر فیلترها
                  </Link>
                  <Link href="/discover" className="btn btn--soft btn--sm" onClick={closeDialog}>
                    دیدن همه
                  </Link>
                </div>
              </div>
            )}

            {phase === "error" && (
              <div className="wheel-stage">
                <p className="wheel-stage__label">{error ?? "خطایی رخ داد"}</p>
                <div className="wheel-result__actions">
                  <button type="button" className="btn btn--primary btn--sm" onClick={startSpin}>
                    تلاش دوباره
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
