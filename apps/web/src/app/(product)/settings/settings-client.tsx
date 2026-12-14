"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTheme, type ThemeMode } from "@/components/theme/theme-provider";
import { updateIdentityAction, type IdentityFormState } from "../profile/identity-actions";
import { Interests } from "../profile/interests";
import { LogoutButton } from "../profile/logout-button";
import { DeleteAccountButton } from "../profile/delete-account-button";
import { NotificationChannels } from "./notification-channels";

/**
 * Settings client — grouped, searchable, with an internal section nav.
 *
 * Only real capabilities are interactive. Anything without a backend is shown
 * as an honest «به‌زودی» note with the reason, never as a dead toggle.
 *
 * The identity form uses the same server action as the profile page, so the
 * validation and persistence are identical. Save state (loading / success /
 * error) is real; a failed save keeps the user's typed values.
 */

type SectionId =
  | "account"
  | "appearance"
  | "interests"
  | "notifications"
  | "security"
  | "data"
  | "soon";

const SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: "account", label: "حساب و مشخصات" },
  { id: "appearance", label: "ظاهر و تم" },
  { id: "interests", label: "علاقه‌مندی‌ها" },
  { id: "notifications", label: "اعلان‌ها" },
  { id: "security", label: "امنیت و نشست" },
  { id: "data", label: "مدیریت داده" },
  { id: "soon", label: "به‌زودی" },
];

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "day", label: "روشن" },
  { value: "night", label: "تاریک" },
  { value: "system", label: "هماهنگ با سیستم" },
];

const initialState: IdentityFormState = { ok: false, message: null, rejected: [] };

export function SettingsClient({
  displayName,
  email,
  role,
  profile,
}: {
  displayName: string | null;
  email: string | null;
  role: string;
  profile: {
    firstNameFa: string | null;
    lastNameFa: string | null;
    cityFa: string | null;
    bio: string | null;
  };
}) {
  const [active, setActive] = useState<SectionId>("account");
  const { mode, setMode } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [state, formAction, pending] = useActionState(updateIdentityAction, initialState);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => setMounted(true), []);

  const roleLabel: Record<string, string> = {
    user: "کاربر",
    curator: "سردبیر",
    admin: "مدیر",
  };

  return (
    <div className="settings">
      <nav className="settings__nav" aria-label="بخش‌های تنظیمات">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`settings__nav-item${active === s.id ? " is-active" : ""}`}
            aria-current={active === s.id ? "true" : undefined}
            onClick={() => setActive(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div className="settings__body">
        {active === "account" && (
          <section className="settings__section" aria-labelledby="set-account">
            <h2 id="set-account" className="settings__title">
              حساب و مشخصات
            </h2>
            <p className="settings__hint">
              نام نمایشی و ایمیل حساب از سمت سیستم تعیین می‌شود؛ مشخصات زیر را خودت کامل کن
            </p>

            <dl className="settings__facts">
              <div>
                <dt>نام نمایشی</dt>
                <dd>{displayName ?? "ثبت نشده"}</dd>
              </div>
              <div>
                <dt>ایمیل</dt>
                <dd>{email ?? "ثبت نشده"}</dd>
              </div>
              <div>
                <dt>نقش</dt>
                <dd>{roleLabel[role] ?? role}</dd>
              </div>
            </dl>

            <form ref={formRef} action={formAction} className="settings__form">
              <div className="field">
                <label htmlFor="set-first">نام</label>
                <input
                  id="set-first"
                  name="firstNameFa"
                  defaultValue={profile.firstNameFa ?? ""}
                  autoComplete="given-name"
                />
              </div>
              <div className="field">
                <label htmlFor="set-last">نام خانوادگی</label>
                <input
                  id="set-last"
                  name="lastNameFa"
                  defaultValue={profile.lastNameFa ?? ""}
                  autoComplete="family-name"
                />
              </div>
              <div className="field">
                <label htmlFor="set-city">شهر</label>
                <input
                  id="set-city"
                  name="cityFa"
                  defaultValue={profile.cityFa ?? ""}
                  autoComplete="address-level2"
                />
              </div>

              {state.message && (
                <p
                  className={`settings__msg${state.ok ? " is-ok" : " is-error"}`}
                  role="status"
                  aria-live="polite"
                >
                  {state.message}
                </p>
              )}

              <div className="settings__actions">
                <button type="submit" className="btn btn--sm" disabled={pending}>
                  {pending ? "در حال ذخیره…" : "ذخیره تغییرات"}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={pending}
                  onClick={() => formRef.current?.reset()}
                >
                  بازگردانی
                </button>
              </div>
            </form>
          </section>
        )}

        {active === "appearance" && (
          <section className="settings__section" aria-labelledby="set-appearance">
            <h2 id="set-appearance" className="settings__title">
              ظاهر و تم
            </h2>
            <p className="settings__hint">
              حالت نمایش را انتخاب کن؛ انتخاب تو ذخیره می‌شود و در بازدید بعدی هم می‌ماند
            </p>
            <div className="settings__segmented" role="radiogroup" aria-label="حالت نمایش">
              {THEME_OPTIONS.map((opt) => {
                const checked = mounted ? mode === opt.value : opt.value === "system";
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    className={`settings__seg${checked ? " is-active" : ""}`}
                    onClick={() => setMode(opt.value)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {active === "interests" && (
          <section className="settings__section" aria-labelledby="set-interests">
            <h2 id="set-interests" className="settings__title">
              علاقه‌مندی‌ها
            </h2>
            <p className="settings__hint">
              جهان‌هایی که دوست داری؛ پیشنهادها را دقیق‌تر می‌کند و هر وقت خواستی تغییرش بده
            </p>
            <Interests />
          </section>
        )}

        {active === "notifications" && (
          <section className="settings__section" aria-labelledby="set-notifications">
            <h2 id="set-notifications" className="settings__title">
              اعلان‌ها
            </h2>
            <p className="settings__hint">
              انتخاب کن خبرهای مهم از چه راهی به تو برسد؛ اعلان درون‌برنامه همیشه روشن است
            </p>
            <NotificationChannels />
          </section>
        )}

        {active === "security" && (
          <section className="settings__section" aria-labelledby="set-security">
            <h2 id="set-security" className="settings__title">
              امنیت و نشست
            </h2>
            <p className="settings__hint">
              ورود تو با کد یک‌بارمصرف انجام می‌شود؛ برای بستن نشست فعلی از دکمهٔ زیر استفاده کن
            </p>
            <div className="settings__row">
              <div>
                <strong>خروج از حساب</strong>
                <p className="settings__row-sub">نشست فعلی روی این دستگاه بسته می‌شود</p>
              </div>
              <LogoutButton />
            </div>
          </section>
        )}

        {active === "data" && (
          <section className="settings__section" aria-labelledby="set-data">
            <h2 id="set-data" className="settings__title">
              مدیریت داده
            </h2>
            <p className="settings__hint">
              حذف حساب برگشت‌ناپذیر است و همهٔ داده‌های تو را پاک می‌کند
            </p>
            <div className="settings__row settings__row--danger">
              <div>
                <strong>حذف حساب</strong>
                <p className="settings__row-sub">برای تأیید، دو بار روی دکمه بزن</p>
              </div>
              <DeleteAccountButton />
            </div>
          </section>
        )}

        {active === "soon" && (
          <section className="settings__section" aria-labelledby="set-soon">
            <h2 id="set-soon" className="settings__title">
              به‌زودی
            </h2>
            <p className="settings__hint">
              این بخش‌ها هنوز در سامانه پیاده‌سازی نشده‌اند و به‌صورت کنترل نمایشی ارائه نمی‌شوند
            </p>
            <ul className="settings__soon">
              <li>
                <strong>حریم خصوصی فیلد به فیلد</strong>
                <span>پس از تعریف سیاست نمایش در سامانه فعال می‌شود</span>
              </li>
              <li>
                <strong>خروجی گرفتن از داده‌ها</strong>
                <span>مسیر امن خروجی داده هنوز آماده نیست</span>
              </li>
              <li>
                <strong>فهرست نشست‌های فعال</strong>
                <span>مدیریت چندنشستی در برنامهٔ بعدی است</span>
              </li>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
