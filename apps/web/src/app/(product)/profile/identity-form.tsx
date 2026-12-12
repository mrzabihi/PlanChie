"use client";

import { useActionState } from "react";
import { updateIdentityAction, type IdentityFormState } from "./identity-actions";
import { JalaliDateField } from "./jalali-date-field";

export interface IdentityFormInitial {
  firstNameFa: string;
  lastNameFa: string;
  firstNameEn: string;
  lastNameEn: string;
  birthDate: string;
  fatherNameFa: string;
  cityFa: string;
  hasNationalId: boolean;
  email: string | null;
  mobileLabel: string | null;
}

const INITIAL_STATE: IdentityFormState = { ok: false, message: null, rejected: [] };

function fieldError(field: string, rejected: string[]): boolean {
  return rejected.includes(field);
}

export function IdentityForm({ initial }: { initial: IdentityFormInitial }) {
  const [state, formAction, isPending] = useActionState(updateIdentityAction, INITIAL_STATE);

  return (
    <form action={formAction} className="identity-form" aria-label="اطلاعات هویتی">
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
              ? "کد ملی ثبت شده است؛ برای تغییر، مقدار جدید را وارد کن (۱۰ رقم)."
              : "تنها برای خودت ذخیره می‌شود و هرگز نمایش عمومی ندارد."}
          </span>
        </div>

        <div className="field">
          <label htmlFor="id-city">شهر</label>
          <input id="id-city" name="cityFa" defaultValue={initial.cityFa} maxLength={64} />
        </div>
      </div>

      <div className="identity-form__readonly">
        <div className="field">
          <label>ایمیل</label>
          <input
            type="text"
            value={initial.email ?? "—"}
            readOnly
            dir="ltr"
            aria-label="ایمیل (فقط‌خواندنی)"
          />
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

      <p className="identity-form__avatar-note subtle">
        آواتار: آپلود تصویر پس از تصمیمِ محل نگه‌داری (Storage) فعال می‌شود؛ فعلاً حرف اول نام
        نمایش داده می‌شود.
      </p>
    </form>
  );
}
