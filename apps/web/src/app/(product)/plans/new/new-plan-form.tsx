"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ArtChoice } from "@planchie/core/artwork";
import { WORLDS } from "@/lib/worlds";
import { landingUrl } from "@/lib/config/domains";
import { WorldIcon } from "@/components/ui/world-icon";
import { PlanCover } from "@/components/sticker/plan-cover";
import { LocationPicker } from "@/components/map/location-picker";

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
type Visibility = "public" | "private";
type JoinPolicy = "open" | "approval" | "invite_only";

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
  { value: "public", label: "عمومی", hint: "در کشف دیده می‌شود (پس از بازبینی تحریریه)." },
  { value: "private", label: "خصوصی", hint: "فقط با لینک دعوت؛ هرگز در جست‌وجو نمی‌آید." },
];

const JOIN: { value: JoinPolicy; label: string; hint: string }[] = [
  { value: "open", label: "باز", hint: "هر کس لینک را داشته باشد می‌تواند عضو شود." },
  { value: "approval", label: "با تأیید میزبان", hint: "درخواست‌ها را خودت تأیید می‌کنی." },
  { value: "invite_only", label: "فقط دعوتی", hint: "فقط افراد دعوت‌شده." },
];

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
  const [startsAt, setStartsAt] = useState(draft?.startsAt ?? prefill.startsAt ?? "");
  const [durationHours, setDurationHours] = useState(draft?.durationHours ?? "");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(draft?.deliveryMode ?? "onsite");
  const [venueName, setVenueName] = useState(draft?.venueName ?? "");
  const [addressBand, setAddressBand] = useState(draft?.addressBand ?? "");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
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

  /** Full draft payload — create (first save) and PATCH (later saves) both accept it. */
  function buildPayload() {
    const startIso = toIso(startsAt);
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
      location:
        deliveryMode === "online"
          ? null
          : {
              venueName: venueName.trim() || null,
              addressBand: addressBand.trim() || null,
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

  async function next() {
    setError(null);
    if (step === 0 && !titleValid) {
      setError("عنوان باید حداقل ۳ نویسه باشد.");
      return;
    }
    if (step === 1 && !durationValid) {
      setError("مدت باید بین ۱ تا ۷۲ ساعت باشد (یا خالی بگذار).");
      return;
    }
    if (step === 4 && !amountValid) {
      setError("مبلغ باید یک عدد نامنفی باشد.");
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
      setError("برای پلن پولی، ظرفیت الزامی است.");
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
    lat,
    lng,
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
                  onChange={(choice) => setArtChoice(choice)}
                  size={88}
                />
              </div>
            </>
          )}

          {/* ۲ — چه زمانی */}
          {step === 1 && (
            <>
              <div className="field">
                <label htmlFor="startsAt">زمان شروع</label>
                <input
                  id="startsAt"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  dir="ltr"
                />
                <span className="hint">اختیاری — می‌توانی بعداً در پیش‌نویس تکمیل کنی.</span>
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
                />
                <span className="hint">اختیاری — مثلاً ۲ برای دو ساعت.</span>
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
                    <label htmlFor="addressBand">باند آدرس</label>
                    <input
                      id="addressBand"
                      value={addressBand}
                      onChange={(e) => setAddressBand(e.target.value)}
                      placeholder="مثلاً: تهران، شمال شهر"
                    />
                    <span className="hint">
                      فقط محله/ناحیه — آدرس دقیق هرگز عمومی نیست و فقط برای اعضای تأییدشده ارسال می‌شود.
                    </span>
                  </div>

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
                      استفاده می‌شود و آدرس دقیق هرگز عمومی نیست.
                    </span>
                  </div>
                </>
              )}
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
                        : "پولی — مبلغ تعیین نشده (تا راه‌اندازی پرداخت، پیش‌نویس)"}
                  </dd>
                </div>
                <div>
                  <dt className="subtle">ظرفیت</dt>
                  <dd>{capacityNum ? `${capacityNum} نفر` : "نامحدود"}</dd>
                </div>
                {startsAt && (
                  <div>
                    <dt className="subtle">شروع</dt>
                    <dd dir="ltr" style={{ unicodeBidi: "plaintext" }}>
                      {startsAt.replace("T", " — ")}
                    </dd>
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
              {summary || "توضیح کوتاه اینجا نمایش داده می‌شود."}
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
