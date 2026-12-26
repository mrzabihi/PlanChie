"use client";

import { useActionState, useEffect, useState } from "react";
import { IRAN_PROVINCES, citiesOfProvince, findProvince } from "@planchie/core/geo/regions";
import { updateIdentityAction, type IdentityFormState } from "./identity-actions";
import { JalaliDateField } from "./jalali-date-field";
import { AvatarPicker } from "./avatar-picker";
import { UsernameField } from "./username-field";

export interface IdentityFormInitial {
  firstNameFa: string;
  lastNameFa: string;
  firstNameEn: string;
  lastNameEn: string;
  birthDate: string;
  fatherNameFa: string;
  cityFa: string;
  cityEn: string;
  provinceFa: string;
  provinceEn: string;
  countryFa: string;
  countryEn: string;
  bio: string;
  avatarUrl: string | null;
  /** Whether the owner already has an uploaded photo (shows it as an option). */
  hasPhoto?: boolean;
  hasNationalId: boolean;
  email: string | null;
  mobileLabel: string | null;
  /** Current canonical username (handle), or null. */
  username: string | null;
  /** PR08 — the profile version this form loaded (optimistic concurrency). */
  updatedAt: number;
}

const INITIAL_STATE: IdentityFormState = { ok: false, message: null, rejected: [] };

function fieldError(field: string, rejected: string[]): boolean {
  return rejected.includes(field);
}

export function IdentityForm({
  initial,
  onSaved,
}: {
  initial: IdentityFormInitial;
  /** Called after a successful save so the sheet can collapse. */
  onSaved?: () => void;
}) {
  const [state, formAction, isPending] = useActionState(updateIdentityAction, INITIAL_STATE);

  // PR06 — province drives the city list. The initial province is matched
  // through the catalog so an Arabic-glyph spelling still selects the right
  // option; an unknown legacy value stays visible as a free-text fallback.
  const initialProvince = findProvince(initial.provinceFa)?.name ?? initial.provinceFa;
  const [province, setProvince] = useState(initialProvince);
  const [city, setCity] = useState(initial.cityFa);
  // PR08 — after a conflict the user can adopt the server's newer version
  // (re-seeding the form) or keep their own input and save again.
  const [version, setVersion] = useState(initial.updatedAt);
  const [seed, setSeed] = useState(initial);
  const [conflict, setConflict] = useState<IdentityFormState["conflict"] | null>(null);
  // Remount key — bumped only when adopting the server's newer version. A
  // successful save advances `version` without remounting the form.
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state.conflict) setConflict(state.conflict);
  }, [state.conflict]);

  // PR08 — advance the hidden `expectedUpdatedAt` whenever the server returns
  // the version it persisted — including the partial-save branch (profile
  // written, some fields rejected), where the row has already advanced and a
  // stale hidden version would falsely conflict on the next submit.
  useEffect(() => {
    if (typeof state.updatedAt === "number") setVersion(state.updatedAt);
  }, [state.updatedAt]);

  function adoptServerVersion() {
    if (!conflict) return;
    const c = conflict.current;
    setSeed({
      ...seed,
      firstNameFa: c.firstNameFa,
      lastNameFa: c.lastNameFa,
      firstNameEn: c.firstNameEn,
      lastNameEn: c.lastNameEn,
      birthDate: c.birthDate,
      fatherNameFa: c.fatherNameFa,
      cityFa: c.cityFa,
      cityEn: c.cityEn,
      provinceFa: c.provinceFa,
      provinceEn: c.provinceEn,
      countryFa: c.countryFa,
      countryEn: c.countryEn,
      bio: c.bio,
      avatarUrl: c.avatarUrl,
    });
    setProvince(findProvince(c.provinceFa)?.name ?? c.provinceFa);
    setCity(c.cityFa);
    setVersion(conflict.currentUpdatedAt);
    setFormKey((k) => k + 1);
    setConflict(null);
  }
  const provinceCities = citiesOfProvince(province);
  const provinceKnown = findProvince(province) !== null;
  const cityKnown = provinceCities.includes(city);

  // Collapse the sheet automatically after a successful save.
  useEffect(() => {
    if (state.ok && onSaved) onSaved();
  }, [state.ok, onSaved]);

  return (
    <form key={formKey} action={formAction} className="identity-form" aria-label="اطلاعات هویتی">
      <input type="hidden" name="expectedUpdatedAt" value={String(version)} />
      {conflict ? (
        <div className="identity-form__conflict" role="alert">
          <p>
            در تب دیگری تغییراتی ذخیره شده؛ ورودی‌ات حفظ شد؛ نسخهٔ تازه را ببین و دوباره ذخیره کن
          </p>
          <button type="button" className="btn btn--soft btn--sm" onClick={adoptServerVersion}>
            نمایش نسخهٔ تازه
          </button>
        </div>
      ) : null}
      <AvatarPicker
        initialAvatar={seed.avatarUrl}
        name={seed.firstNameFa || seed.firstNameEn || ""}
        hasPhoto={initial.hasPhoto ?? false}
      />

      <UsernameField initial={initial.username} />

      <div className="identity-form__grid">
        <div className="field">
          <label htmlFor="id-fname-fa">نام</label>
          <input
            id="id-fname-fa"
            name="firstNameFa"
            defaultValue={seed.firstNameFa}
            maxLength={64}
            autoComplete="given-name"
          />
        </div>

        <div className="field">
          <label htmlFor="id-lname-fa">نام خانوادگی</label>
          <input
            id="id-lname-fa"
            name="lastNameFa"
            defaultValue={seed.lastNameFa}
            maxLength={64}
            autoComplete="family-name"
          />
        </div>

        <div className="field">
          <label htmlFor="id-fname-en">First name (انگلیسی)</label>
          <input
            id="id-fname-en"
            name="firstNameEn"
            defaultValue={seed.firstNameEn}
            maxLength={64}
            dir="ltr"
            autoComplete="given-name"
          />
        </div>

        <div className="field">
          <label htmlFor="id-lname-en">Last name (انگلیسی)</label>
          <input
            id="id-lname-en"
            name="lastNameEn"
            defaultValue={seed.lastNameEn}
            maxLength={64}
            dir="ltr"
            autoComplete="family-name"
          />
        </div>

        <div className={`field${fieldError("birthDate", state.rejected) ? " field--error" : ""}`}>
          <label htmlFor="id-birth">تاریخ تولد</label>
          <JalaliDateField name="birthDate" value={seed.birthDate || null} />
        </div>

        <div className="field">
          <label htmlFor="id-father">نام پدر</label>
          <input
            id="id-father"
            name="fatherNameFa"
            defaultValue={seed.fatherNameFa}
            maxLength={64}
          />
        </div>

        <div className={`field${fieldError("nationalId", state.rejected) ? " field--error" : ""}`}>
          <label htmlFor="id-national">کد ملی</label>
          <input
            id="id-national"
            name="nationalId"
            inputMode="numeric"
            maxLength={10}
            dir="ltr"
            autoComplete="off"
            placeholder={initial.hasNationalId ? "••••••••••" : ""}
            className="identity-form__national"
          />
          <span className="hint">
            {initial.hasNationalId
              ? "کد ملی ثبت شده است؛ برای تغییر، مقدار جدید را وارد کن (۱۰ رقم)"
              : "تنها برای خودت ذخیره می‌شود و هرگز نمایش عمومی ندارد"}
          </span>
        </div>
      </div>

      <div className="field">
        <label htmlFor="id-bio">دربارهٔ من</label>
        <textarea
          id="id-bio"
          name="bio"
          defaultValue={seed.bio}
          maxLength={280}
          rows={3}
          placeholder="یک خط دربارهٔ خودت؛ این متن در پروفایل و دعوت‌نامه دیده می‌شود"
        />
        <span className="hint">حداکثر ۲۸۰ نویسه</span>
      </div>

      <fieldset className="identity-form__location">
        <legend>موقعیت</legend>
        <p className="subtle identity-form__location-hint">
          استان و شهر را انتخاب کن تا پیشنهادهای همان شهر جلوتر بیایند؛ بدون GPS هم کار می‌کند
        </p>
        <div className="identity-form__grid">
          <div className={`field${fieldError("provinceFa", state.rejected) ? " field--error" : ""}`}>
            <label htmlFor="id-province-fa">استان</label>
            <select
              id="id-province-fa"
              name="provinceFa"
              value={province}
              onChange={(e) => {
                setProvince(e.target.value);
                setCity("");
              }}
            >
              <option value="">انتخاب استان</option>
              {IRAN_PROVINCES.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
              {province !== "" && !provinceKnown ? (
                <option value={province}>{province}</option>
              ) : null}
            </select>
            {fieldError("provinceFa", state.rejected) ? (
              <span className="hint hint--error">این استان شناخته نشد؛ یکی از فهرست را انتخاب کن</span>
            ) : null}
          </div>
          <div className={`field${fieldError("cityFa", state.rejected) ? " field--error" : ""}`}>
            <label htmlFor="id-city-fa">شهر</label>
            <select
              id="id-city-fa"
              name="cityFa"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={!provinceKnown}
            >
              <option value="">{provinceKnown ? "انتخاب شهر" : "اول استان را انتخاب کن"}</option>
              {provinceCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              {city !== "" && !cityKnown ? <option value={city}>{city}</option> : null}
            </select>
            {fieldError("cityFa", state.rejected) ? (
              <span className="hint hint--error">این شهر در استان انتخاب‌شده نیست</span>
            ) : null}
          </div>
          <div className="field">
            <label htmlFor="id-city-en">City (English)</label>
            <input
              id="id-city-en"
              name="cityEn"
              defaultValue={seed.cityEn}
              maxLength={64}
              dir="ltr"
            />
          </div>
          <div className="field">
            <label htmlFor="id-province-en">Province (English)</label>
            <input
              id="id-province-en"
              name="provinceEn"
              defaultValue={seed.provinceEn}
              maxLength={64}
              dir="ltr"
            />
          </div>
          <div className="field">
            <label htmlFor="id-country-fa">کشور (فارسی)</label>
            <input
              id="id-country-fa"
              name="countryFa"
              defaultValue={seed.countryFa}
              maxLength={64}
            />
          </div>
          <div className="field">
            <label htmlFor="id-country-en">Country (English)</label>
            <input
              id="id-country-en"
              name="countryEn"
              defaultValue={seed.countryEn}
              maxLength={64}
              dir="ltr"
            />
          </div>
        </div>
      </fieldset>

      <div className="identity-form__readonly">
        <div className={`field${fieldError("email", state.rejected) ? " field--error" : ""}`}>
          <label htmlFor="id-email">ایمیل</label>
          <input
            id="id-email"
            name="email"
            type="email"
            defaultValue={initial.email ?? ""}
            dir="ltr"
            autoComplete="email"
            placeholder="name@example.com"
            aria-describedby="id-email-hint"
          />
          <span id="id-email-hint" className="hint">
            برای اطلاع‌رسانی و بازیابی حساب استفاده می‌شود
          </span>
        </div>
        <div className="field">
          <label>شمارهٔ موبایل</label>
          <input
            type="text"
            value={initial.mobileLabel ?? "با احراز هویت تأیید شده"}
            readOnly
            dir="ltr"
            aria-label="شمارهٔ موبایل (فقط‌خواندنی)"
          />
        </div>
      </div>

      <div className="identity-form__actions">
        <button type="submit" className="btn" disabled={isPending}>
          {isPending ? "در حال ذخیره…" : "ذخیرهٔ اطلاعات هویتی"}
        </button>

        {state.message && (
          <span
            className={state.ok ? "success-text" : "error-text"}
            role="status"
            aria-live="polite"
          >
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
