"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useTheme, type ThemeMode } from "@/components/theme/theme-provider";
import { useMotionPreference } from "@/components/motion/motion-preference-provider";
import type { MotionMode } from "@/lib/motion-preference";
import { updateIdentityAction, type IdentityFormState } from "../profile/identity-actions";
import { Interests } from "../profile/interests";
import { LogoutButton } from "../profile/logout-button";
import { NotificationChannels } from "./notification-channels";
import { VisibilityPanel } from "./visibility-panel";
import { VisibilityPreview } from "./visibility-preview";
import { BlockingPanel } from "./blocking-panel";
import { SearchHistoryPanel } from "./search-history-panel";
import { SessionsPanel } from "./sessions-panel";
import { LoginMethodPanel } from "./login-method-panel";
import { DataActions } from "./data-actions";
import { searchSettings } from "@/lib/settings-search";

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
  | "visibility"
  | "security"
  | "data"
  | "soon";

const SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: "account", label: "حساب و مشخصات" },
  { id: "appearance", label: "ظاهر و تم" },
  { id: "interests", label: "علاقه‌مندی‌ها" },
  { id: "notifications", label: "اعلان‌ها" },
  { id: "visibility", label: "حریم خصوصی" },
  { id: "security", label: "امنیت و نشست" },
  { id: "data", label: "مدیریت داده" },
  { id: "soon", label: "به‌زودی" },
];

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "day", label: "روشن" },
  { value: "night", label: "تاریک" },
  { value: "system", label: "هماهنگ با سیستم" },
];

const MOTION_OPTIONS: Array<{ value: MotionMode; label: string }> = [
  { value: "system", label: "هماهنگ با سیستم" },
  { value: "reduce", label: "کاهش حرکت" },
  { value: "full", label: "حرکت کامل" },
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
    updatedAt: number;
  };
}) {
  const [active, setActive] = useState<SectionId>("account");
  const { mode, setMode } = useTheme();
  const { mode: motionMode, setMode: setMotionMode } = useMotionPreference();
  const [mounted, setMounted] = useState(false);
  const [state, formAction, pending] = useActionState(updateIdentityAction, initialState);
  const formRef = useRef<HTMLFormElement | null>(null);
  // PR08 — optimistic concurrency: the form carries the `updatedAt` it loaded.
  // On conflict the user can adopt the server's newer version and save again.
  const [version, setVersion] = useState(profile.updatedAt);
  const [seed, setSeed] = useState(profile);
  const [conflict, setConflict] = useState<IdentityFormState["conflict"] | null>(null);
  // Remount key — bumped only when the form must re-seed its uncontrolled
  // inputs (adopting the server's newer version). A successful save advances
  // `version` WITHOUT remounting, so the user's typed values stay on screen.
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state.conflict) setConflict(state.conflict);
  }, [state.conflict]);

  // PR08 — the server returns the profile version it persisted. Advance the
  // hidden `expectedUpdatedAt` whenever a version comes back — including the
  // partial-save branch (profile written, some fields rejected), where the row
  // has already advanced and a stale hidden version would falsely conflict on
  // the next submit.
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
      cityFa: c.cityFa,
      bio: c.bio,
    });
    setVersion(conflict.currentUpdatedAt);
    setFormKey((k) => k + 1);
    setConflict(null);
  }
  const searchRef = useRef<HTMLInputElement | null>(null);

  // ST01 — settings search: a Persian phrase opens the matching section
  // directly, and «بازگشت به جستجو» returns to the search results.
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [cameFromSearch, setCameFromSearch] = useState(false);
  const results = useMemo(() => searchSettings(query), [query]);

  useEffect(() => setMounted(true), []);

  function openFromSearch(id: SectionId) {
    setActive(id);
    setSearching(false);
    setCameFromSearch(true);
  }

  function backToSearch() {
    setSearching(true);
    setCameFromSearch(false);
    setQuery("");
    requestAnimationFrame(() => searchRef.current?.focus());
  }

  const roleLabel: Record<string, string> = {
    user: "کاربر",
    curator: "سردبیر",
    admin: "مدیر",
  };

  return (
    <div className="settings">
      <div className="settings__side">
        <div className="settings__search">
          <label htmlFor="settings-search" className="sr-only">
            جست‌وجوی تنظیمات
          </label>
          <input
            id="settings-search"
            ref={searchRef}
            type="search"
            className="input"
            placeholder="جست‌وجو در تنظیمات…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearching(true);
            }}
            onFocus={() => setSearching(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) {
                e.preventDefault();
                openFromSearch(results[0].id);
              }
              if (e.key === "Escape") {
                setQuery("");
                setSearching(false);
              }
            }}
          />
        </div>

        {searching ? (
          <div className="settings__results" role="listbox" aria-label="نتایج جست‌وجو">
            {results.length === 0 ? (
              <p className="settings__no-result">بخشی با این عبارت پیدا نشد</p>
            ) : (
              results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="settings__nav-item"
                  onClick={() => openFromSearch(r.id)}
                >
                  {r.label}
                </button>
              ))
            )}
          </div>
        ) : (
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
        )}
      </div>

      <div className="settings__body">
        {cameFromSearch && !searching && (
          <button type="button" className="settings__back" onClick={backToSearch}>
            بازگشت به جست‌وجو
          </button>
        )}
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

            <form key={formKey} ref={formRef} action={formAction} className="settings__form">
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
              <div className="field">
                <label htmlFor="set-first">نام</label>
                <input
                  id="set-first"
                  name="firstNameFa"
                  defaultValue={seed.firstNameFa ?? ""}
                  autoComplete="given-name"
                />
              </div>
              <div className="field">
                <label htmlFor="set-last">نام خانوادگی</label>
                <input
                  id="set-last"
                  name="lastNameFa"
                  defaultValue={seed.lastNameFa ?? ""}
                  autoComplete="family-name"
                />
              </div>
              <div className="field">
                <label htmlFor="set-city">شهر</label>
                <input
                  id="set-city"
                  name="cityFa"
                  defaultValue={seed.cityFa ?? ""}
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

            <h3 className="settings__subtitle">حرکت و انیمیشن</h3>
            <p className="settings__hint">
              با کاهش حرکت، انیمیشن‌ها متوقف می‌شوند و دفترچهٔ گذرنامه در حالت ساده و خوانا نمایش داده می‌شود
            </p>
            <div className="settings__segmented" role="radiogroup" aria-label="حالت حرکت">
              {MOTION_OPTIONS.map((opt) => {
                const checked = mounted ? motionMode === opt.value : opt.value === "system";
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    className={`settings__seg${checked ? " is-active" : ""}`}
                    onClick={() => setMotionMode(opt.value)}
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
            <h3 className="settings__subtitle">تاریخچهٔ جست‌وجو</h3>
            <SearchHistoryPanel />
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

        {active === "visibility" && (
          <section className="settings__section" aria-labelledby="set-visibility">
            <h2 id="set-visibility" className="settings__title">
              حریم خصوصی
            </h2>
            <p className="settings__hint">
              هر فیلد پروفایل را جداگانه عمومی یا خصوصی کن؛ فیلد خصوصی در جست‌وجوی افراد و کارت همکاران دیده نمی‌شود
            </p>
            <VisibilityPanel />
            <h3 className="settings__subtitle">نمایش برای دیگران</h3>
            <VisibilityPreview />
            <h3 className="settings__subtitle">مسدودها و مجوز مکان</h3>
            <BlockingPanel />
          </section>
        )}

        {active === "security" && (
          <section className="settings__section" aria-labelledby="set-security">
            <h2 id="set-security" className="settings__title">
              امنیت و نشست
            </h2>
            <p className="settings__hint">
              ورود تو با کد یک‌بارمصرف انجام می‌شود؛ نشست‌های فعال را ببین و نشست مشکوک را لغو کن
            </p>
            <SessionsPanel />
            <LoginMethodPanel currentEmail={email} />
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
              سه عمل مستقل: خروج از حساب، دریافت داده‌هایت، یا درخواست حذف حساب؛ عمل‌های حساس به تأیید تازهٔ هویت نیاز دارند
            </p>
            <DataActions email={email} />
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
                <strong>بخش‌های بعدی</strong>
                <span>هر قابلیت تازه پس از پیاده‌سازی واقعی در همین صفحه ظاهر می‌شود</span>
              </li>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
