"use client";

import { useActionState, useEffect } from "react";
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

  // Collapse the sheet automatically after a successful save.
  useEffect(() => {
    if (state.ok && onSaved) onSaved();
  }, [state.ok, onSaved]);

  return (
    <form action={formAction} className="identity-form" aria-label="اطلاعات هویتی">
      <AvatarPicker
        initialAvatar={initial.avatarUrl}
        name={initial.firstNameFa || initial.firstNameEn || ""}
        hasPhoto={initial.hasPhoto ?? false}
      />

      <UsernameField initial={initial.username} />

      <div className="identity-form__grid">
        <div className="field">
          <label htmlFor="id-fname-fa">نام</label>
          <input
            id="id-fname-fa"
            name="firstNameFa"
            defaultValue={initial.firstNameFa}
            maxLength={64}
            autoComplete="given-name"
          />
        </div>

        <div className="field">
          <label htmlFor="id-lname-fa">نام خانوادگی</label>
          <input
            id="id-lname-fa"
            name="lastNameFa"
            defaultValue={initial.lastNameFa}
            maxLength={64}
            autoComplete="family-name"
          />
        </div>

        <div className="field">
          <label htmlFor="id-fname-en">First name (انگلیسی)</label>
          <input
            id="id-fname-en"
            name="firstNameEn"
            defaultValue={initial.firstNameEn}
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
            defaultValue={initial.lastNameEn}
            maxLength={64}
            dir="ltr"
            autoComplete="family-name"
          />
        </div>

        <div className={`field${fieldError("birthDate", state.rejected) ? " field--error" : ""}`}>
          <label htmlFor="id-birth">تاریخ تولد</label>
          <JalaliDateField name="birthDate" value={initial.birthDate || null} />
        </div>

        <div className="field">
          <label htmlFor="id-father">نام پدر</label>
          <input
            id="id-father"
            name="fatherNameFa"
            defaultValue={initial.fatherNameFa}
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
          defaultValue={initial.bio}
          maxLength={280}
          rows={3}
          placeholder="یک خط دربارهٔ خودت؛ این متن در پروفایل و دعوت‌نامه دیده می‌شود"
        />
        <span className="hint">حداکثر ۲۸۰ نویسه</span>
      </div>

      <fieldset className="identity-form__location">
        <legend>موقعیت</legend>
        <p className="subtle identity-form__location-hint">
          شهر، استان و کشور را هم به فارسی و هم به انگلیسی وارد کن
        </p>
        <div className="identity-form__grid">
          <div className="field">
            <label htmlFor="id-city-fa">شهر (فارسی)</label>
            <input id="id-city-fa" name="cityFa" defaultValue={initial.cityFa} maxLength={64} />
          </div>
          <div className="field">
            <label htmlFor="id-city-en">City (English)</label>
            <input
              id="id-city-en"
              name="cityEn"
              defaultValue={initial.cityEn}
              maxLength={64}
              dir="ltr"
            />
          </div>
          <div className="field">
            <label htmlFor="id-province-fa">استان (فارسی)</label>
            <input
              id="id-province-fa"
              name="provinceFa"
              defaultValue={initial.provinceFa}
              maxLength={64}
            />
          </div>
          <div className="field">
            <label htmlFor="id-province-en">Province (English)</label>
            <input
              id="id-province-en"
              name="provinceEn"
              defaultValue={initial.provinceEn}
              maxLength={64}
              dir="ltr"
            />
          </div>
          <div className="field">
            <label htmlFor="id-country-fa">کشور (فارسی)</label>
            <input
              id="id-country-fa"
              name="countryFa"
              defaultValue={initial.countryFa}
              maxLength={64}
            />
          </div>
          <div className="field">
            <label htmlFor="id-country-en">Country (English)</label>
            <input
              id="id-country-en"
              name="countryEn"
              defaultValue={initial.countryEn}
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
