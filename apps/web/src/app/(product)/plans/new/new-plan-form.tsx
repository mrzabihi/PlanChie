"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WORLDS } from "@/lib/worlds";

type PriceModel = "free" | "paid";
type DeliveryMode = "onsite" | "online" | "hybrid";
type Visibility = "public" | "private" | "invite_only";

const STEPS = ["جهان و عنوان", "جزئیات", "بازبینی"] as const;

const DELIVERY: { value: DeliveryMode; label: string }[] = [
  { value: "onsite", label: "حضوری" },
  { value: "online", label: "آنلاین" },
  { value: "hybrid", label: "ترکیبی" },
];

const VISIBILITY: { value: Visibility; label: string; hint: string }[] = [
  { value: "public", label: "عمومی", hint: "در کشف دیده می‌شود (پس از بازبینی تحریریه)." },
  { value: "private", label: "خصوصی", hint: "فقط با لینک دعوت؛ هرگز در جست‌وجو نمی‌آید." },
  { value: "invite_only", label: "فقط دعوتی", hint: "فقط افراد دعوت‌شده می‌توانند ببینند." },
];

export function NewPlanForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);

  const [title, setTitle] = useState("");
  const [world, setWorld] = useState(WORLDS[0]?.id ?? "آرامش");
  const [summary, setSummary] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("onsite");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [priceModel, setPriceModel] = useState<PriceModel>("free");
  const [capacity, setCapacity] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const titleValid = title.trim().length >= 3;
  const capacityNum = capacity ? Number(capacity) : null;
  const capacityValid =
    priceModel === "free" || (capacityNum !== null && Number.isFinite(capacityNum) && capacityNum >= 1);

  function next() {
    setError(null);
    if (step === 0 && !titleValid) {
      setError("عنوان باید حداقل ۳ نویسه باشد.");
      return;
    }
    if (step === 1 && !capacityValid) {
      setError("برای پلن پولی، ظرفیت الزامی است.");
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function back() {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          world,
          priceModel,
          capacity: capacityNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ساخت پلن");
      router.push("/plans");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  const worldObj = WORLDS.find((w) => w.id === world);

  return (
    <div className="wizard">
      {/* Stepper */}
      <ol className="wizard__steps" aria-label="مراحل ساخت پلن">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`wizard__step${i === step ? " is-current" : ""}${i < step ? " is-done" : ""}`}
            aria-current={i === step ? "step" : undefined}
          >
            <span className="wizard__step-num fa-num">{i + 1}</span>
            <span className="wizard__step-label">{label}</span>
          </li>
        ))}
      </ol>

      <div className="wizard__grid">
        <form
          className="wizard__form card card--glass"
          onSubmit={(e) => {
            e.preventDefault();
            if (step < STEPS.length - 1) next();
            else void submit();
          }}
        >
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
            </>
          )}

          {step === 1 && (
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

              <fieldset className="field">
                <legend>دیده‌شدن</legend>
                <div className="wizard__radios">
                  {VISIBILITY.map((v) => (
                    <label key={v.value} className={`wizard__radio${visibility === v.value ? " is-active" : ""}`}>
                      <input
                        type="radio"
                        name="visibility"
                        value={v.value}
                        checked={visibility === v.value}
                        onChange={() => setVisibility(v.value)}
                      />
                      <span className="wizard__radio-title">{v.label}</span>
                      <span className="hint">{v.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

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
              </div>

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
            </>
          )}

          {step === 2 && (
            <div className="wizard__review">
              <h2>بازبینی</h2>
              <p className="subtle">پلن به‌صورت پیش‌نویس ساخته می‌شود؛ بعداً می‌توانی منتشرش کنی.</p>
              <dl className="wizard__review-list">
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
                  <dt className="subtle">قیمت</dt>
                  <dd>{priceModel === "free" ? "رایگان" : "پولی"}</dd>
                </div>
                <div>
                  <dt className="subtle">ظرفیت</dt>
                  <dd>{capacityNum ? `${capacityNum} نفر` : "نامحدود"}</dd>
                </div>
              </dl>
            </div>
          )}

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}

          <div className="wizard__actions">
            {step > 0 && (
              <button type="button" className="btn btn--ghost" onClick={back} disabled={busy}>
                قبلی
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="submit" className="btn">
                بعدی
              </button>
            ) : (
              <button type="submit" className="btn" disabled={busy}>
                {busy ? "در حال ساخت…" : "ساخت پیش‌نویس"}
              </button>
            )}
          </div>
        </form>

        {/* Live preview */}
        <aside className="wizard__preview" aria-label="پیش‌نمایش پلن">
          <span className="subtle wizard__preview-label">پیش‌نمایش زنده</span>
          <div className="plan-card card">
            <div className="plan-card__top">
              <span className="badge badge--gold">
                {worldObj?.icon} {worldObj?.label}
              </span>
              <span className="badge">{DELIVERY.find((d) => d.value === deliveryMode)?.label}</span>
            </div>
            <h3 className="plan-card__title">{title || "عنوان پلن تو"}</h3>
            <p className="plan-card__summary muted">
              {summary || "توضیح کوتاه اینجا نمایش داده می‌شود."}
            </p>
            <div className="plan-card__meta">
              <span className="subtle">{priceModel === "free" ? "رایگان" : "پرداختی"}</span>
              <span className="subtle">·</span>
              <span className="subtle">{capacityNum ? `${capacityNum} نفر` : "ظرفیت نامحدود"}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
