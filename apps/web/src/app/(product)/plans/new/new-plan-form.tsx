"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ArtChoice } from "@planchie/core/artwork";
import {
  faDigits,
  formatJalali,
  jalaliMonthLength,
  jalaliMonthName,
  jalaliWeekday,
  PERSIAN_WEEKDAYS,
} from "@planchie/core/jalali";
import {
  composeStartsAt,
  formatStartsSummary,
  parseStartsAt,
  tehranTodayJalali,
} from "./starts-at";
import { WORLDS } from "@/lib/worlds";
import { landingUrl } from "@/lib/config/domains";
import { WorldIcon } from "@/components/ui/world-icon";
import { IconArrowLeft, IconCalendar, IconClock } from "@/components/ui/icons";
import { PlanCover } from "@/components/sticker/plan-cover";
import { LocationPicker } from "@/components/map/location-picker";
import { PeoplePicker } from "@/components/plan/people-picker";
import { PlanMediaUploader, type PlanMediaItem } from "@/components/plan/plan-media-uploader";

export interface NewPlanPrefill {
  title: string | null;
  desc: string | null;
  world: string | null;
  sourceArticleId: string | null;
  articleTitle: string | null;
  articleSlug: string | null;
  /** `datetime-local` string (Tehran wall time) when arriving from the calendar. */
  startsAt: string | null;
}

/**
 * Resume data for an existing DRAFT (Wizard §1): the server resolves the draft
 * to plain strings so the form never re-derives timezones or enums. All fields
 * map one-to-one onto the form's local state.
 */
export interface DraftPrefill {
  id: string;
  title: string | null;
  desc: string | null;
  world: string | null;
  artChoice: ArtChoice | null;
  startsAt: string;
  durationHours: string;
  deliveryMode: DeliveryMode;
  venueName: string;
  addressBand: string;
  addressExact: string;
  /** Reveal offset for the exact address: "start" | "1h" | "3h" | "24h" | "now". */
  addressRevealOffset: RevealOffset;
  meetingLink: string;
  /** Reveal offset for the meeting link. */
  linkRevealOffset: RevealOffset;
  ageMin: string;
  ageMax: string;
  requiresGuardian: boolean;
  physicalLevel: PhysicalLevel | "";
  visibility: Visibility;
  joinPolicy: JoinPolicy;
  priceModel: PriceModel;
  capacity: string;
  /** Price in Toman for display/entry (stored as Rial = ×10). */
  amountToman: string;
  /** Last reached wizard step (0–4) so resume returns to it. */
  step: number;
}

type PriceModel = "free" | "paid";
type DeliveryMode = "onsite" | "online" | "hybrid";
type Visibility = "public" | "private" | "confidential";
type JoinPolicy = "open" | "approval" | "invite_only";
type PhysicalLevel = "easy" | "moderate" | "hard" | "extreme";
/** When a time-gated field becomes visible, relative to the plan start. */
type RevealOffset = "start" | "1h" | "3h" | "24h" | "now";

/**
 * The five questions of the J2 spec, in order:
 *   چه تجربه‌ای → چه زمانی → کجا → با چه کسانی → با چه هزینه‌ای
 */
const STEPS = ["چه تجربه‌ای", "چه زمانی", "کجا", "با چه کسانی", "با چه هزینه‌ای"] as const;

const DELIVERY: { value: DeliveryMode; label: string }[] = [
  { value: "onsite", label: "حضوری" },
  { value: "online", label: "آنلاین" },
  { value: "hybrid", label: "ترکیبی" },
];

const VISIBILITY: { value: Visibility; label: string; hint: string }[] = [
  { value: "public", label: "عمومی", hint: "در کشف دیده می‌شود، پس از بازبینی تحریریه" },
  { value: "private", label: "خصوصی", hint: "فقط با لینک دعوت؛ هرگز در جست‌وجو نمی‌آید" },
  {
    value: "confidential",
    label: "محرمانه",
    hint: "فقط افراد دعوت‌شده پس از ورود می‌بینند؛ جزئیات حساس پنهان می‌ماند",
  },
];

/** Reveal-offset choices for a time-gated field (address / meeting link). */
const REVEAL_OFFSETS: { value: RevealOffset; label: string }[] = [
  { value: "now", label: "همین حالا" },
  { value: "24h", label: "۲۴ ساعت قبل از شروع" },
  { value: "3h", label: "۳ ساعت قبل از شروع" },
  { value: "1h", label: "۱ ساعت قبل از شروع" },
  { value: "start", label: "همزمان با شروع" },
];

const PHYSICAL: { value: PhysicalLevel; label: string }[] = [
  { value: "easy", label: "سبک" },
  { value: "moderate", label: "متوسط" },
  { value: "hard", label: "سخت" },
  { value: "extreme", label: "بسیار سخت" },
];

/** Hours before start for a reveal offset; null = reveal at start. */
function revealOffsetHours(offset: RevealOffset): number | null {
  switch (offset) {
    case "now":
      return 0;
    case "24h":
      return 24;
    case "3h":
      return 3;
    case "1h":
      return 1;
    case "start":
      return null;
  }
}

const JOIN: { value: JoinPolicy; label: string; hint: string }[] = [
  { value: "open", label: "باز", hint: "هر کس لینک را داشته باشد می‌تواند عضو شود" },
  { value: "approval", label: "با تأیید میزبان", hint: "درخواست‌ها را خودت تأیید می‌کنی" },
  { value: "invite_only", label: "فقط دعوتی", hint: "فقط افراد دعوت‌شده" },
];

const pad2 = (n: number): string => String(n).padStart(2, "0");

/**
 * On-brand Jalali date + time picker for the «چه زمانی» step. It is a thin,
 * controlled wrapper around the canonical `startsAt` string — the value never
 * leaves the `YYYY-MM-DDTHH:mm` shape the rest of the wizard depends on.
 */
function WhenPicker({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const parsed = parseStartsAt(value);
  const today = tehranTodayJalali();

  const [view, setView] = useState<{ jy: number; jm: number }>(() => {
    const base = parsed ?? today;
    return { jy: base.jy, jm: base.jm };
  });
  const [open, setOpen] = useState(false);
  const [hh, setHh] = useState(parsed?.hh ?? 18);
  const [mm, setMm] = useState(parsed?.mm ?? 0);

  const length = jalaliMonthLength(view.jy, view.jm);
  const firstWeekday = jalaliWeekday(view.jy, view.jm, 1);
  const isCurrentMonth = view.jy === today.jy && view.jm === today.jm;

  const hours = Array.from({ length: 24 }, (_, i) => i);
  // 5-minute steps, but always include the current minute so a draft with an
  // off-grid minute (e.g. 18:37) still renders a matching option.
  const minuteSet = new Set<number>(Array.from({ length: 12 }, (_, i) => i * 5));
  minuteSet.add(mm);
  const minutes = Array.from(minuteSet).sort((a, b) => a - b);

  function shiftMonth(delta: number) {
    setView((v) => {
      let jy = v.jy;
      let jm = v.jm + delta;
      if (jm < 1) {
        jm = 12;
        jy -= 1;
      } else if (jm > 12) {
        jm = 1;
        jy += 1;
      }
      return { jy, jm };
    });
  }

  function pickDay(jd: number) {
    onChange(composeStartsAt(view.jy, view.jm, jd, hh, mm));
    setOpen(false);
  }

  function changeTime(nextHh: number, nextMm: number) {
    setHh(nextHh);
    setMm(nextMm);
    if (parsed) onChange(composeStartsAt(parsed.jy, parsed.jm, parsed.jd, nextHh, nextMm));
  }

  function clear() {
    onChange("");
    setHh(18);
    setMm(0);
  }

  // Leading blanks so the 1st lands under its weekday column.
  const cells: Array<{ jd: number | null; isToday: boolean; isSelected: boolean }> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push({ jd: null, isToday: false, isSelected: false });
  for (let jd = 1; jd <= length; jd += 1) {
    cells.push({
      jd,
      isToday: isCurrentMonth && jd === today.jd,
      isSelected:
        parsed !== null && parsed.jy === view.jy && parsed.jm === view.jm && parsed.jd === jd,
    });
  }

  const summary = formatStartsSummary(value);

  const monthLabel = `${jalaliMonthName(view.jm)} ${faDigits(view.jy)}`;

  return (
    <div className="wizard2__when">
      <div className={`wizard2__when-summary${parsed ? " is-set" : ""}`}>
        <span className="wizard2__when-icon" aria-hidden="true">
          <IconCalendar size={18} />
        </span>
        <span className="wizard2__when-text">
          {summary ?? <span className="wizard2__when-placeholder">هنوز زمانی انتخاب نکرده‌ای</span>}
        </span>
        {parsed && (
          <button type="button" className="wizard2__when-clear" onClick={clear}>
            پاک کردن
          </button>
        )}
      </div>

      <button
        type="button"
        className="wizard2__when-toggle"
        aria-expanded={open}
        aria-controls="when-calendar"
        onClick={() => setOpen((o) => !o)}
      >
        <IconCalendar size={16} />
        {open ? "بستن تقویم" : parsed ? "تغییر روز" : "انتخاب روز"}
      </button>

      {open && (
        <div className="wizard2__cal" id="when-calendar">
          <div className="wizard2__cal-nav">
            <button
              type="button"
              className="wizard2__cal-navbtn"
              aria-label={`ماه قبل، ${jalaliMonthName(view.jm === 1 ? 12 : view.jm - 1)}`}
              onClick={() => shiftMonth(-1)}
            >
              <IconArrowLeft size={16} className="wizard2__cal-arrow wizard2__cal-arrow--prev" />
            </button>
            <div className="wizard2__cal-center">
              <span className="wizard2__cal-month">{monthLabel}</span>
              {!isCurrentMonth && (
                <button
                  type="button"
                  className="wizard2__cal-today"
                  onClick={() => setView({ jy: today.jy, jm: today.jm })}
                >
                  امروز
                </button>
              )}
            </div>
            <button
              type="button"
              className="wizard2__cal-navbtn"
              aria-label={`ماه بعد، ${jalaliMonthName(view.jm === 12 ? 1 : view.jm + 1)}`}
              onClick={() => shiftMonth(1)}
            >
              <IconArrowLeft size={16} className="wizard2__cal-arrow wizard2__cal-arrow--next" />
            </button>
          </div>

          <div className="wizard2__cal-weekdays" aria-hidden="true">
            {PERSIAN_WEEKDAYS.map((w) => (
              <span key={w} className="wizard2__cal-weekday">
                {w}
              </span>
            ))}
          </div>

          <div className="wizard2__cal-grid" role="group" aria-label={`تقویم ${monthLabel}`}>
            {cells.map((c, i) => {
              if (c.jd === null) {
                return (
                  <span
                    key={`e-${i}`}
                    className="wizard2__cal-cell wizard2__cal-cell--empty"
                    aria-hidden="true"
                  />
                );
              }
              const jd = c.jd;
              return (
                <button
                  key={jd}
                  type="button"
                  className={`wizard2__cal-cell${c.isToday ? " is-today" : ""}${
                    c.isSelected ? " is-selected" : ""
                  }`}
                  aria-current={c.isSelected ? "date" : undefined}
                  aria-label={`${formatJalali(view.jy, view.jm, jd)}${
                    c.isToday ? "، امروز" : ""
                  }`}
                  onClick={() => pickDay(jd)}
                >
                  <span className="wizard2__cal-daynum">{faDigits(jd)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="wizard2__time">
        <span className="wizard2__time-icon" aria-hidden="true">
          <IconClock size={16} />
        </span>
        <label className="wizard2__time-field">
          <span>ساعت</span>
          <select value={hh} onChange={(e) => changeTime(Number(e.target.value), mm)}>
            {hours.map((h) => (
              <option key={h} value={h}>
                {faDigits(pad2(h))}
              </option>
            ))}
          </select>
        </label>
        <span className="wizard2__time-sep" aria-hidden="true">
          :
        </span>
        <label className="wizard2__time-field">
          <span>دقیقه</span>
          <select value={mm} onChange={(e) => changeTime(hh, Number(e.target.value))}>
            {minutes.map((m) => (
              <option key={m} value={m}>
                {faDigits(pad2(m))}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export function NewPlanForm({
  prefill,
  draft,
}: {
  prefill: NewPlanPrefill;
  draft?: DraftPrefill | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState(() => {
    const s = draft?.step ?? 0;
    return Number.isInteger(s) && s >= 0 && s < STEPS.length ? s : 0;
  });

  const [draftId, setDraftId] = useState<string | null>(draft?.id ?? null);

  const [title, setTitle] = useState(draft?.title ?? prefill.title?.trim() ?? "");
  const [world, setWorld] = useState(() => {
    const candidate = draft?.world ?? prefill.world;
    return candidate && WORLDS.some((w) => w.id === candidate)
      ? candidate
      : WORLDS[0]?.id ?? "آرامش";
  });
  const [summary, setSummary] = useState(draft?.desc ?? prefill.desc ?? "");
  const [artChoice, setArtChoice] = useState<ArtChoice | null>(draft?.artChoice ?? null);
  const [mediaItems, setMediaItems] = useState<PlanMediaItem[]>([]);
  const [coverId, setCoverId] = useState<string | null>(null);
  const [thumbId, setThumbId] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState(draft?.startsAt ?? prefill.startsAt ?? "");
  const [durationHours, setDurationHours] = useState(draft?.durationHours ?? "");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(draft?.deliveryMode ?? "onsite");
  const [venueName, setVenueName] = useState(draft?.venueName ?? "");
  const [addressBand, setAddressBand] = useState(draft?.addressBand ?? "");
  const [addressExact, setAddressExact] = useState(draft?.addressExact ?? "");
  const [addressRevealOffset, setAddressRevealOffset] = useState<RevealOffset>(
    draft?.addressRevealOffset ?? "start",
  );
  const [meetingLink, setMeetingLink] = useState(draft?.meetingLink ?? "");
  const [linkRevealOffset, setLinkRevealOffset] = useState<RevealOffset>(
    draft?.linkRevealOffset ?? "start",
  );
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [ageMin, setAgeMin] = useState(draft?.ageMin ?? "");
  const [ageMax, setAgeMax] = useState(draft?.ageMax ?? "");
  const [requiresGuardian, setRequiresGuardian] = useState(draft?.requiresGuardian ?? false);
  const [physicalLevel, setPhysicalLevel] = useState<PhysicalLevel | "">(
    draft?.physicalLevel ?? "",
  );
  const [visibility, setVisibility] = useState<Visibility>(draft?.visibility ?? "public");
  const [joinPolicy, setJoinPolicy] = useState<JoinPolicy>(draft?.joinPolicy ?? "open");
  const [priceModel, setPriceModel] = useState<PriceModel>(draft?.priceModel ?? "free");
  const [capacity, setCapacity] = useState(draft?.capacity ?? "");
  const [amountToman, setAmountToman] = useState(draft?.amountToman ?? "");

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const titleValid = title.trim().length >= 3;
  const capacityNum = capacity ? Number(capacity) : null;
  const capacityValid =
    priceModel === "free" || (capacityNum !== null && Number.isFinite(capacityNum) && capacityNum >= 1);
  // Price is entered in Toman (the display unit) and stored in Rial (×10).
  const amountTomanNum = amountToman ? Number(amountToman) : null;
  const amountValid =
    priceModel === "free" ||
    amountTomanNum === null ||
    (Number.isFinite(amountTomanNum) && amountTomanNum >= 0);
  const durationNum = durationHours ? Number(durationHours) : null;
  const durationValid =
    durationNum === null || (Number.isFinite(durationNum) && durationNum > 0 && durationNum <= 72);

  /** datetime-local → ISO with Tehran offset (the plan's timezone). */
  function toIso(local: string): string | null {
    if (!local) return null;
    const ms = Date.parse(`${local}:00.000+03:30`);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }

  /**
   * Resolve a reveal offset into an absolute ISO instant, anchored on the plan
   * start. "now" → the current instant; "start" → null (reveal at start, the
   * server falls back to startsAt). If there is no start yet, a non-"now"
   * offset can't be anchored, so it also falls back to null.
   */
  function revealIso(offset: RevealOffset, startIso: string | null): string | null {
    if (offset === "now") return new Date().toISOString();
    const hours = revealOffsetHours(offset);
    if (hours === null || !startIso) return null;
    return new Date(Date.parse(startIso) - hours * 3600_000).toISOString();
  }

  const ageMinNum = ageMin ? Number(ageMin) : null;
  const ageMaxNum = ageMax ? Number(ageMax) : null;
  const ageValid =
    ageMinNum === null ||
    ageMaxNum === null ||
    (Number.isFinite(ageMinNum) &&
      Number.isFinite(ageMaxNum) &&
      ageMinNum >= 0 &&
      ageMaxNum <= 120 &&
      ageMinNum <= ageMaxNum);
  const meetingLinkValid =
    deliveryMode === "online" || deliveryMode === "hybrid"
      ? meetingLink.trim() === "" || /^https?:\/\/\S+$/i.test(meetingLink.trim())
      : true;

  /** Full draft payload — create (first save) and PATCH (later saves) both accept it. */
  function buildPayload() {
    const startIso = toIso(startsAt);
    const hasOnline = deliveryMode === "online" || deliveryMode === "hybrid";
    return {
      title: title.trim(),
      description: summary.trim() || undefined,
      world,
      artChoice: artChoice ?? undefined,
      deliveryMode,
      visibility,
      joinPolicy,
      priceModel,
      capacity: capacityNum,
      // Toman → Rial (×10). Free plans carry no amount.
      amount: priceModel === "paid" && amountTomanNum !== null ? Math.round(amountTomanNum * 10) : null,
      currency: "IRR" as const,
      draftStep: step,
      startsAt: startIso,
      endsAt:
        startIso && durationNum
          ? new Date(Date.parse(startIso) + durationNum * 3600_000).toISOString()
          : null,
      // Online/hybrid meeting link + its reveal instant (null = reveal at start).
      meetingLink: hasOnline && meetingLink.trim() ? meetingLink.trim() : null,
      meetingLinkRevealAt: hasOnline ? revealIso(linkRevealOffset, startIso) : null,
      // Age & physical policy.
      ageMin: ageMinNum,
      ageMax: ageMaxNum,
      requiresGuardian,
      physicalLevel: physicalLevel || null,
      location:
        deliveryMode === "online"
          ? null
          : {
              venueName: venueName.trim() || null,
              addressBand: addressBand.trim() || null,
              addressExact: addressExact.trim() || null,
              addressRevealAt: revealIso(addressRevealOffset, startIso),
              lat,
              lng,
            },
      // Magazine attribution only rides the CREATE — it is immutable thereafter.
      sourceArticleId: prefill.sourceArticleId ?? undefined,
    };
  }

  /** Create on first step, then PATCH — a draft is persisted at every step. */
  async function saveCurrent(): Promise<string | null> {
    if (draftId) {
      const res = await fetch(`/api/plans/${draftId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ذخیرهٔ پیش‌نویس");
      return draftId;
    }

    const res = await fetch("/api/plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(buildPayload()),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ساخت پلن");
    return typeof data?.id === "string" ? (data.id as string) : null;
  }

  /** Ensure a draft exists (create on first use) and return its id. */
  async function ensureDraft(): Promise<string | null> {
    if (draftId) return draftId;
    const id = await saveCurrent();
    if (id) setDraftId(id);
    return id;
  }

  // Load the existing gallery when resuming a draft.
  useEffect(() => {
    if (!draftId) return;
    let alive = true;
    fetch(`/api/plans/${draftId}/media`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { media?: PlanMediaItem[] } | null) => {
        if (!alive || !d?.media) return;
        setMediaItems(d.media);
        const cover = d.media.find((m) => m.isCover);
        if (cover) setCoverId(cover.id);
      })
      .catch(() => {
        /* gallery stays empty; upload still works */
      });
    return () => {
      alive = false;
    };
  }, [draftId]);

  async function next() {
    setError(null);
    if (step === 0 && !titleValid) {
      setError("عنوان باید حداقل ۳ نویسه باشد");
      return;
    }
    if (step === 1 && !durationValid) {
      setError("مدت باید بین ۱ تا ۷۲ ساعت باشد، یا خالی بگذار");
      return;
    }
    if (step === 2 && !meetingLinkValid) {
      setError("لینک جلسه باید با http یا https شروع شود");
      return;
    }
    if (step === 2 && !ageValid) {
      setError("محدوده سنی نامعتبر است؛ حداقل نباید از حداکثر بیشتر باشد");
      return;
    }
    if (step === 4 && !amountValid) {
      setError("مبلغ باید یک عدد نامنفی باشد");
      return;
    }

    setBusy(true);
    try {
      const id = await saveCurrent();
      if (id) setDraftId(id);
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  function back() {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  }

  async function submit() {
    setError(null);
    if (!capacityValid) {
      setError("برای پلن پولی، ظرفیت الزامی است");
      return;
    }

    setBusy(true);
    try {
      await saveCurrent();
      router.push("/plans");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
      setBusy(false);
    }
  }

  // Autosave: once a draft exists (first "next" created it), any edit persists
  // via a debounced PATCH so the host never loses progress on navigation.
  // Gated on a valid title so we never persist a half-typed, invalid draft.
  useEffect(() => {
    if (!draftId || !titleValid) return;
    setSaveState("saving");
    const t = setTimeout(() => {
      void (async () => {
        try {
          await saveCurrent();
          setSaveState("saved");
        } catch {
          setSaveState("error");
        }
      })();
    }, 800);
    return () => clearTimeout(t);
  }, [
    draftId,
    title,
    world,
    summary,
    artChoice,
    startsAt,
    durationHours,
    deliveryMode,
    venueName,
    addressBand,
    addressExact,
    addressRevealOffset,
    meetingLink,
    linkRevealOffset,
    lat,
    lng,
    ageMin,
    ageMax,
    requiresGuardian,
    physicalLevel,
    visibility,
    joinPolicy,
    priceModel,
    capacity,
    amountToman,
    step,
  ]);

  const worldObj = WORLDS.find((w) => w.id === world);

  return (
    <div className="wizard2">
      {/* ── Magazine source banner — the plan is born from an article ── */}
      {prefill.sourceArticleId ? (
        <p className="wizard2-source" role="note">
          این پلن از مطلب مجله ساخته می‌شود
          {prefill.articleSlug ? (
            <a
              href={landingUrl(`/magazine/articles/${prefill.articleSlug}`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {prefill.articleTitle ? `«${prefill.articleTitle}»` : "مشاهدهٔ مطلب"}
              <span aria-hidden="true"> ↗</span>
            </a>
          ) : (
            prefill.articleTitle ?? ""
          )}
        </p>
      ) : null}

      {/* ── Resume banner — continuing a previously saved draft ── */}
      {draft?.id ? (
        <p className="wizard2-source" role="note">
          در حال ادامهٔ پیش‌نویس — تغییرات بعدی روی همین پیش‌نویس ذخیره می‌شود.
        </p>
      ) : null}

      {/* ── Stepper ─────────────────────────────────────────────────── */}
      <ol className="wizard2__steps" aria-label="مراحل ساخت پلن">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`wizard2__step${i === step ? " is-current" : ""}${i < step ? " is-done" : ""}`}
            aria-current={i === step ? "step" : undefined}
          >
            <span className="wizard2__step-num fa-num">{i + 1}</span>
            <span>{label}</span>
            {i < STEPS.length - 1 && <span className="wizard2__step-sep" aria-hidden="true" />}
          </li>
        ))}
      </ol>

      <div className="wizard2__grid">
        <form
          className="wizard2__form"
          onSubmit={(e) => {
            e.preventDefault();
            if (step < STEPS.length - 1) void next();
            else void submit();
          }}
        >
          {/* ۱ — چه تجربه‌ای */}
          {step === 0 && (
            <>
              <div className="field">
                <label htmlFor="title">عنوان پلن</label>
                <input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: پیاده‌روی صبحگاهی در دربند"
                  minLength={3}
                  required
                />
                <span className="hint">یک عنوان کوتاه و روشن.</span>
              </div>

              <div className="field">
                <label htmlFor="world">جهان</label>
                <select id="world" value={world} onChange={(e) => setWorld(e.target.value)}>
                  {WORLDS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="summary">توضیح کوتاه</label>
                <textarea
                  id="summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="این تجربه چه حسی دارد؟ برای چه کسانی مناسب است؟"
                />
              </div>

              <div className="field">
                <span className="hint">تصویر روی جلد پلن — به‌صورت خودکار پیشنهاد می‌شود و می‌توانی عوضش کنی.</span>
                <PlanCover
                  world={world}
                  topic={title}
                  value={artChoice}
                  planId={draftId}
                  onChange={(choice) => {
                    setArtChoice(choice);
                    if (choice.kind !== "upload") setCoverId(null);
                  }}
                  size={88}
                />
              </div>

              <div className="field">
                <PlanMediaUploader
                  planId={draftId}
                  ensureDraft={ensureDraft}
                  items={mediaItems}
                  onChange={setMediaItems}
                  coverId={coverId}
                  onCoverChange={(id) => {
                    setCoverId(id);
                    setArtChoice(id ? { kind: "upload", key: id } : { kind: "auto" });
                  }}
                  thumbId={thumbId}
                  onThumbChange={setThumbId}
                />
              </div>
            </>
          )}

          {/* ۲ — چه زمانی */}
          {step === 1 && (
            <>
              <div className="field">
                <label>زمان شروع</label>
                <WhenPicker value={startsAt} onChange={setStartsAt} />
                <span className="hint">اختیاری، می‌توانی بعداً در پیش‌نویس تکمیل کنی</span>
              </div>

              <div className="field">
                <label htmlFor="duration">مدت (ساعت)</label>
                <input
                  id="duration"
                  type="number"
                  min={1}
                  max={72}
                  step={0.5}
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                  inputMode="decimal"
                />
                <span className="hint">اختیاری، مثلاً ۲ برای دو ساعت</span>
              </div>
            </>
          )}

          {/* ۳ — کجا */}
          {step === 2 && (
            <>
              <div className="field">
                <label htmlFor="delivery">نوع برگزاری</label>
                <select
                  id="delivery"
                  value={deliveryMode}
                  onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
                >
                  {DELIVERY.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              {deliveryMode !== "online" && (
                <>
                  <div className="field">
                    <label htmlFor="venueName">نام مکان</label>
                    <input
                      id="venueName"
                      value={venueName}
                      onChange={(e) => setVenueName(e.target.value)}
                      placeholder="مثلاً: پارک ملت"
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="addressBand">محدوده (عمومی)</label>
                    <input
                      id="addressBand"
                      value={addressBand}
                      onChange={(e) => setAddressBand(e.target.value)}
                      placeholder="مثلاً: تهران، شمال شهر"
                    />
                    <span className="hint">
                      فقط محله یا ناحیه؛ این بخش برای همه دیده می‌شود.
                    </span>
                  </div>

                  <div className="field">
                    <label htmlFor="addressExact">نشانی دقیق (پنهان تا زمان نمایش)</label>
                    <input
                      id="addressExact"
                      value={addressExact}
                      onChange={(e) => setAddressExact(e.target.value)}
                      placeholder="مثلاً: خیابان ولیعصر، کوچه بهار، پلاک ۱۲"
                    />
                    <span className="hint">
                      نشانی دقیق هرگز عمومی نیست و فقط از زمان انتخاب‌شده برای افراد مجاز نمایش داده
                      می‌شود.
                    </span>
                  </div>

                  {addressExact.trim() && (
                    <div className="field">
                      <label htmlFor="addressReveal">زمان نمایش نشانی دقیق</label>
                      <select
                        id="addressReveal"
                        value={addressRevealOffset}
                        onChange={(e) => setAddressRevealOffset(e.target.value as RevealOffset)}
                      >
                        {REVEAL_OFFSETS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="field">
                    <label>انتخاب روی نقشه</label>
                    <LocationPicker
                      value={lat !== null && lng !== null ? { lat, lng } : null}
                      onChange={(picked) => {
                        setLat(picked.lat);
                        setLng(picked.lng);
                        if (picked.addressBand) setAddressBand(picked.addressBand);
                      }}
                    />
                    <span className="hint">
                      با جست‌وجو یا کلیک روی نقشه نقطه را انتخاب کن؛ مختصات فقط برای نمایش و مسیریابی
                      استفاده می‌شود.
                    </span>
                  </div>
                </>
              )}

              {(deliveryMode === "online" || deliveryMode === "hybrid") && (
                <>
                  <div className="field">
                    <label htmlFor="meetingLink">لینک جلسه یا پخش آنلاین</label>
                    <input
                      id="meetingLink"
                      type="url"
                      dir="ltr"
                      value={meetingLink}
                      onChange={(e) => setMeetingLink(e.target.value)}
                      placeholder="https://meet.example.com/…"
                    />
                    <span className="hint">
                      لینک واقعی جلسه (مثلاً Google Meet یا اسکای‌روم). اگر پلتفرم پخش زنده ندارد، فقط
                      لینک معتبر را ثبت کن.
                    </span>
                  </div>

                  {meetingLink.trim() && (
                    <div className="field">
                      <label htmlFor="linkReveal">زمان نمایش لینک</label>
                      <select
                        id="linkReveal"
                        value={linkRevealOffset}
                        onChange={(e) => setLinkRevealOffset(e.target.value as RevealOffset)}
                      >
                        {REVEAL_OFFSETS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <span className="hint">
                        لینک تا این زمان در صفحه و API پنهان می‌ماند و فقط برای افراد مجاز باز می‌شود.
                      </span>
                    </div>
                  )}
                </>
              )}

              <fieldset className="field">
                <legend>شرایط سنی و جسمانی (اختیاری)</legend>
                <div className="wizard2__inline-fields">
                  <label className="wizard2__inline-field">
                    <span>حداقل سن</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      inputMode="numeric"
                      value={ageMin}
                      onChange={(e) => setAgeMin(e.target.value)}
                      placeholder="مثلاً ۱۸"
                    />
                  </label>
                  <label className="wizard2__inline-field">
                    <span>حداکثر سن</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      inputMode="numeric"
                      value={ageMax}
                      onChange={(e) => setAgeMax(e.target.value)}
                      placeholder="اختیاری"
                    />
                  </label>
                </div>
                <label className="wizard2__check">
                  <input
                    type="checkbox"
                    checked={requiresGuardian}
                    onChange={(e) => setRequiresGuardian(e.target.checked)}
                  />
                  <span>حضور کودک فقط با والد یا سرپرست</span>
                </label>
                <label className="wizard2__inline-field" style={{ marginBlockStart: "var(--space-3)" }}>
                  <span>سختی جسمانی</span>
                  <select
                    value={physicalLevel}
                    onChange={(e) => setPhysicalLevel(e.target.value as PhysicalLevel | "")}
                  >
                    <option value="">تعیین نشده</option>
                    {PHYSICAL.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </fieldset>
            </>
          )}

          {/* ۴ — با چه کسانی */}
          {step === 3 && (
            <>
              <fieldset className="field">
                <legend>دیده‌شدن</legend>
                <div className="wizard2__radios">
                  {VISIBILITY.map((v) => (
                    <label
                      key={v.value}
                      className={`wizard2__radio${visibility === v.value ? " is-active" : ""}`}
                    >
                      <input
                        type="radio"
                        name="visibility"
                        value={v.value}
                        checked={visibility === v.value}
                        onChange={() => setVisibility(v.value)}
                      />
                      <span className="wizard2__radio-title">{v.label}</span>
                      <span className="hint">{v.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="field">
                <legend>سیاست عضویت</legend>
                <div className="wizard2__radios">
                  {JOIN.map((j) => (
                    <label
                      key={j.value}
                      className={`wizard2__radio${joinPolicy === j.value ? " is-active" : ""}`}
                    >
                      <input
                        type="radio"
                        name="joinPolicy"
                        value={j.value}
                        checked={joinPolicy === j.value}
                        onChange={() => setJoinPolicy(j.value)}
                      />
                      <span className="wizard2__radio-title">{j.label}</span>
                      <span className="hint">{j.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="field">
                <legend>همکاران</legend>
                <p className="hint">
                  می‌توانی چند نفر از کاربران واقعی را با نقش مشخص به این پلن اضافه کنی.
                </p>
                {draftId ? (
                  <PeoplePicker planId={draftId} />
                ) : (
                  <p className="hint">برای افزودن همکار، اول عنوان را بنویس و «بعدی» را بزن.</p>
                )}
              </fieldset>
            </>
          )}

          {/* ۵ — با چه هزینه‌ای */}
          {step === 4 && (
            <>
              <div className="field">
                <label htmlFor="price">نوع قیمت</label>
                <select
                  id="price"
                  value={priceModel}
                  onChange={(e) => setPriceModel(e.target.value as PriceModel)}
                >
                  <option value="free">رایگان</option>
                  <option value="paid">پولی</option>
                </select>
                {priceModel === "paid" && (
                  <span className="hint">
                    انتشار پلن پولی تا راه‌اندازی پرداخت فعال نیست؛ پلن به‌صورت پیش‌نویس می‌ماند.
                  </span>
                )}
              </div>

              {priceModel === "paid" && (
                <div className="field">
                  <label htmlFor="amount">مبلغ هر نفر (تومان)</label>
                  <input
                    id="amount"
                    type="number"
                    min={0}
                    step={1000}
                    inputMode="numeric"
                    value={amountToman}
                    onChange={(e) => setAmountToman(e.target.value)}
                    placeholder="مثلاً: ۱۵۰۰۰۰"
                    dir="ltr"
                  />
                  <span className="hint">
                    مبلغ به تومان وارد می‌شود و به‌صورت ریال (×۱۰) ذخیره می‌گردد. اختیاری — می‌توانی
                    بعداً تکمیل کنی.
                  </span>
                </div>
              )}

              <div className="field">
                <label htmlFor="capacity">
                  ظرفیت {priceModel === "paid" ? "(برای پلن پولی الزامی)" : "(خالی = نامحدود)"}
                </label>
                <input
                  id="capacity"
                  type="number"
                  min={1}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  required={priceModel === "paid"}
                />
              </div>

              <h2 style={{ fontSize: "var(--text-xl)", fontWeight: 300, marginBlockEnd: "var(--space-2)" }}>
                بازبینی
              </h2>
              <dl className="wizard2__review-list">
                <div>
                  <dt className="subtle">عنوان</dt>
                  <dd>{title || "—"}</dd>
                </div>
                <div>
                  <dt className="subtle">جهان</dt>
                  <dd>{worldObj?.label}</dd>
                </div>
                <div>
                  <dt className="subtle">نوع برگزاری</dt>
                  <dd>{DELIVERY.find((d) => d.value === deliveryMode)?.label}</dd>
                </div>
                <div>
                  <dt className="subtle">دیده‌شدن</dt>
                  <dd>{VISIBILITY.find((v) => v.value === visibility)?.label}</dd>
                </div>
                <div>
                  <dt className="subtle">سیاست عضویت</dt>
                  <dd>{JOIN.find((j) => j.value === joinPolicy)?.label}</dd>
                </div>
                <div>
                  <dt className="subtle">قیمت</dt>
                  <dd>
                    {priceModel === "free"
                      ? "رایگان"
                      : amountTomanNum !== null && amountTomanNum > 0
                        ? `${amountTomanNum.toLocaleString("fa-IR")} تومان (تا راه‌اندازی پرداخت، پیش‌نویس)`
                        : "پولی، مبلغ تعیین نشده (تا راه‌اندازی پرداخت، پیش‌نویس)"}
                  </dd>
                </div>
                <div>
                  <dt className="subtle">ظرفیت</dt>
                  <dd>{capacityNum ? `${capacityNum} نفر` : "نامحدود"}</dd>
                </div>
                {startsAt && (
                  <div>
                    <dt className="subtle">شروع</dt>
                    <dd>{formatStartsSummary(startsAt) ?? startsAt}</dd>
                  </div>
                )}
                {deliveryMode !== "online" && venueName.trim() && (
                  <div>
                    <dt className="subtle">مکان</dt>
                    <dd>
                      {venueName}
                      {addressBand.trim() ? ` · ${addressBand}` : ""}
                    </dd>
                  </div>
                )}
                {(deliveryMode === "online" || deliveryMode === "hybrid") && meetingLink.trim() && (
                  <div>
                    <dt className="subtle">لینک جلسه</dt>
                    <dd>
                      ثبت شد
                      {linkRevealOffset !== "now"
                        ? ` · نمایش ${REVEAL_OFFSETS.find((o) => o.value === linkRevealOffset)?.label}`
                        : ""}
                    </dd>
                  </div>
                )}
                {addressExact.trim() && deliveryMode !== "online" && (
                  <div>
                    <dt className="subtle">نشانی دقیق</dt>
                    <dd>
                      ثبت شد
                      {addressRevealOffset !== "now"
                        ? ` · نمایش ${REVEAL_OFFSETS.find((o) => o.value === addressRevealOffset)?.label}`
                        : ""}
                    </dd>
                  </div>
                )}
                {(ageMinNum !== null || ageMaxNum !== null || requiresGuardian || physicalLevel) && (
                  <div>
                    <dt className="subtle">شرایط حضور</dt>
                    <dd>
                      {[
                        ageMinNum !== null && ageMaxNum !== null
                          ? `${ageMinNum} تا ${ageMaxNum} سال`
                          : ageMinNum !== null
                            ? `بالای ${ageMinNum} سال`
                            : ageMaxNum !== null
                              ? `تا ${ageMaxNum} سال`
                              : null,
                        requiresGuardian ? "همراه سرپرست" : null,
                        physicalLevel ? PHYSICAL.find((p) => p.value === physicalLevel)?.label : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </dd>
                  </div>
                )}
              </dl>
            </>
          )}

          {error && (
            <p className="error-text" role="alert" style={{ marginBlockStart: "var(--space-4)" }}>
              {error}
            </p>
          )}

          {saveState !== "idle" && (
            <p className="subtle" aria-live="polite">
              {saveState === "saving"
                ? "در حال ذخیره…"
                : saveState === "saved"
                  ? "ذخیره شد"
                  : "ذخیرهٔ خودکار ناموفق بود"}
            </p>
          )}

          <div className="wizard2__actions">
            {step > 0 && (
              <button type="button" className="btn btn--ghost" onClick={back} disabled={busy}>
                قبلی
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="submit" className="btn" disabled={busy}>
                {busy ? "در حال ذخیره…" : "بعدی"}
              </button>
            ) : (
              <button type="submit" className="btn" disabled={busy}>
                {busy ? "در حال ذخیره…" : "ساخت پیش‌نویس"}
              </button>
            )}
          </div>
        </form>

        {/* ── Live preview: a floating clay plate, not a framed card ── */}
        <aside className="wizard2__preview" aria-label="پیش‌نمایش پلن">
          <span className="wizard2__preview-label">پیش‌نمایش زنده</span>

          {worldObj && (
            <div className="wizard2__plate">
              <Image
                src={worldObj.art}
                alt=""
                width={1024}
                height={768}
                sizes="(max-width: 900px) 80vw, 360px"
              />
            </div>
          )}

          <div className="wizard2__preview-body">
            <div className="wizard2__preview-cover">
              <PlanCover
                world={world}
                topic={title}
                value={artChoice}
                planId={draftId}
                editable={false}
                size={72}
              />
            </div>
            <span className="wizard2__preview-world">
              <WorldIcon world={world} size={15} />
              {worldObj?.label}
            </span>
            <h3 className="wizard2__preview-title">{title || "عنوان پلن تو"}</h3>
            <p className="wizard2__preview-summary">
              {summary || "توضیح کوتاه اینجا نمایش داده می‌شود"}
            </p>
            <span className="wizard2__preview-meta">
              <span>
                {priceModel === "free"
                  ? "رایگان"
                  : amountTomanNum !== null && amountTomanNum > 0
                    ? `${amountTomanNum.toLocaleString("fa-IR")} تومان`
                    : "پرداختی"}
              </span>
              <span aria-hidden="true">·</span>
              <span>{capacityNum ? `${capacityNum} نفر` : "ظرفیت نامحدود"}</span>
              <span aria-hidden="true">·</span>
              <span>{DELIVERY.find((d) => d.value === deliveryMode)?.label}</span>
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
