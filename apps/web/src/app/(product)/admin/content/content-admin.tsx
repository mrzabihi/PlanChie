"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type {
  ContentBannerView,
  ContentCategoryView,
  ContentFeaturedView,
  ContentSnapshot,
} from "@planchie/core";

const WORLD_FA: Record<string, string> = {
  آرامش: "آرامش",
  ماجراجویی: "ماجراجویی",
  اجتماعی: "اجتماعی",
  خلاقیت: "خلاقیت",
  فرهنگ: "فرهنگ",
  طبیعت: "طبیعت",
  شبانه: "شبانه",
};

type Tab = "categories" | "banners" | "featured";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "categories", label: "دسته‌ها" },
  { id: "banners", label: "بنرها" },
  { id: "featured", label: "پلن‌های ویژه" },
];

/** Shared shape of the inline create/edit form for each entity. */
interface CategoryForm {
  id?: string;
  slug: string;
  title: string;
  blurb: string;
  world: string;
  kind: "world" | "rail";
}
interface BannerForm {
  id?: string;
  slotKey: string;
  title: string;
  lead: string;
  cta: string;
  href: string;
  desktop: string;
  mobile: string;
  alt: string;
}
interface FeaturedForm {
  id?: string;
  planId: string;
  reason: string;
}

const emptyCategory: CategoryForm = { slug: "", title: "", blurb: "", world: "", kind: "rail" };
const emptyBanner: BannerForm = {
  slotKey: "",
  title: "",
  lead: "",
  cta: "",
  href: "",
  desktop: "",
  mobile: "",
  alt: "",
};
const emptyFeatured: FeaturedForm = { planId: "", reason: "" };

export function ContentAdmin({ snapshot }: { snapshot: ContentSnapshot }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("categories");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [catForm, setCatForm] = useState<CategoryForm>(emptyCategory);
  const [bnrForm, setBnrForm] = useState<BannerForm>(emptyBanner);
  const [featForm, setFeatForm] = useState<FeaturedForm>(emptyFeatured);
  const [editingCat, setEditingCat] = useState(false);
  const [editingBnr, setEditingBnr] = useState(false);
  const [editingFeat, setEditingFeat] = useState(false);

  async function post(url: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok?: boolean; message_fa?: string };
      if (!res.ok || !json.ok) {
        setError(json.message_fa ?? "ذخیره نشد.");
        return;
      }
      router.refresh();
    } catch {
      setError("ارتباط برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(url: string, entity: { id: string; isActive: boolean }) {
    await post(url, { ...entity, isActive: !entity.isActive });
  }

  async function removeFeatured(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/content/featured", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = (await res.json()) as { ok?: boolean; message_fa?: string };
      if (!res.ok || !json.ok) {
        setError(json.message_fa ?? "حذف نشد.");
        return;
      }
      router.refresh();
    } catch {
      setError("ارتباط برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ct">
      <header className="ct-head">
        <h1 className="ct-title">محتوای ادمین</h1>
        <p className="ct-sub">
          دسته‌ها، بنرها و پلن‌های ویژه — محتوای دیتامحوری که خانه و کشف را شکل می‌دهد.
        </p>
      </header>

      <div className="ct-bar">
        <span className="ct-chip ct-chip--demo">{snapshot.mode === "demo" ? "نمونه/توسعه" : "اتصال: دیتابیس"}</span>
        <span className="ct-chip">محیط: توسعه</span>
        <span className="ct-chip">
          آخرین داده:{" "}
          {new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "medium" }).format(
            new Date(snapshot.asOf),
          )}
        </span>
        <button className="ct-refresh" type="button" onClick={() => router.refresh()}>
          به‌روزرسانی
        </button>
      </div>

      <p className="ct-note" role="note">
        نوشتن در حالت توسعه به انبار حافظه‌ای متصل است و با شروع دوبارهٔ سرور پاک می‌شود؛ در
        محیط عملیاتی همین فیلدها به جدول‌های <code>content_*</code> می‌روند (مهاجرت 0020).
      </p>

      <div className="ct-tabs" role="tablist" aria-label="بخش‌های محتوا">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`ct-tab${tab === t.id ? " is-active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="ct-error" role="alert">
          {error}
        </p>
      )}

      {tab === "categories" && (
        <CategoriesTab
          items={snapshot.categories}
          form={catForm}
          setForm={setCatForm}
          editing={editingCat}
          setEditing={setEditingCat}
          busy={busy}
          onSave={(body) => post("/api/admin/content/categories", body)}
          onToggle={(c) => toggle("/api/admin/content/categories", c)}
        />
      )}
      {tab === "banners" && (
        <BannersTab
          items={snapshot.banners}
          form={bnrForm}
          setForm={setBnrForm}
          editing={editingBnr}
          setEditing={setEditingBnr}
          busy={busy}
          onSave={(body) => post("/api/admin/content/banners", body)}
          onToggle={(b) => toggle("/api/admin/content/banners", b)}
        />
      )}
      {tab === "featured" && (
        <FeaturedTab
          items={snapshot.featured}
          form={featForm}
          setForm={setFeatForm}
          editing={editingFeat}
          setEditing={setEditingFeat}
          busy={busy}
          onSave={(body) => post("/api/admin/content/featured", body)}
          onToggle={(f) => toggle("/api/admin/content/featured", f)}
          onRemove={removeFeatured}
        />
      )}
    </div>
  );
}

// ── Categories ───────────────────────────────────────────────────────────

function CategoriesTab({
  items,
  form,
  setForm,
  editing,
  setEditing,
  busy,
  onSave,
  onToggle,
}: {
  items: ContentCategoryView[];
  form: CategoryForm;
  setForm: (f: CategoryForm) => void;
  editing: boolean;
  setEditing: (b: boolean) => void;
  busy: boolean;
  onSave: (body: CategoryForm) => void;
  onToggle: (c: ContentCategoryView) => void;
}) {
  return (
    <section className="ct-panel">
      <div className="ct-panel__head">
        <h2 className="ct-panel__title">دسته‌ها ({items.length})</h2>
        <button
          className="ct-btn"
          type="button"
          onClick={() => {
            setEditing(!editing);
            if (!editing) setForm(emptyCategory);
          }}
        >
          {editing ? "بستن فرم" : "+ دستهٔ جدید"}
        </button>
      </div>

      {editing && (
        <form
          className="ct-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(form);
          }}
        >
          <div className="ct-grid">
            <label className="ct-field">
              <span>نامک (شناسهٔ یکتا)</span>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required dir="ltr" />
            </label>
            <label className="ct-field">
              <span>عنوان</span>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </label>
            <label className="ct-field">
              <span>جهان (اختیاری)</span>
              <select value={form.world} onChange={(e) => setForm({ ...form, world: e.target.value })}>
                <option value="">— هیچ</option>
                {Object.keys(WORLD_FA).map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
            <label className="ct-field">
              <span>نوع</span>
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "world" | "rail" })}>
                <option value="world">جهان</option>
                <option value="rail">دستهٔ ریل</option>
              </select>
            </label>
            <label className="ct-field ct-field--wide">
              <span>توضیح کوتاه</span>
              <input value={form.blurb} onChange={(e) => setForm({ ...form, blurb: e.target.value })} />
            </label>
          </div>
          <button className="ct-btn ct-btn--primary" type="submit" disabled={busy}>
            {form.id ? "ذخیره تغییرات" : "افزودن دسته"}
          </button>
        </form>
      )}

      <div className="ct-table-wrap" role="table" aria-label="دسته‌ها">
        <div className="ct-row ct-row--head" role="row">
          <span role="columnheader">عنوان</span>
          <span role="columnheader">نامک</span>
          <span role="columnheader">جهان</span>
          <span role="columnheader">نوع</span>
          <span role="columnheader">وضعیت</span>
          <span role="columnheader">عملیات</span>
        </div>
        {items.map((c) => (
          <div key={c.id} className="ct-row" role="row">
            <span role="cell" className="ct-cell--title">
              {c.title}
            </span>
            <span role="cell" dir="ltr">
              {c.slug}
            </span>
            <span role="cell">{c.world ? (WORLD_FA[c.world] ?? c.world) : "—"}</span>
            <span role="cell">{c.kind === "world" ? "جهان" : "ریل"}</span>
            <span role="cell">
              <em className={c.isActive ? "ct-live" : "ct-off"}>{c.isActive ? "فعال" : "غیرفعال"}</em>
            </span>
            <span role="cell" className="ct-cell--actions">
              <button
                className="ct-btn ct-btn--sm"
                type="button"
                onClick={() => {
                  setForm({
                    id: c.id,
                    slug: c.slug,
                    title: c.title,
                    blurb: c.blurb ?? "",
                    world: c.world ?? "",
                    kind: c.kind,
                  });
                  setEditing(true);
                }}
              >
                ویرایش
              </button>
              <button className="ct-btn ct-btn--sm ct-btn--soft" type="button" onClick={() => onToggle(c)}>
                {c.isActive ? "غیرفعال کن" : "فعال کن"}
              </button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Banners ──────────────────────────────────────────────────────────────

function BannersTab({
  items,
  form,
  setForm,
  editing,
  setEditing,
  busy,
  onSave,
  onToggle,
}: {
  items: ContentBannerView[];
  form: BannerForm;
  setForm: (f: BannerForm) => void;
  editing: boolean;
  setEditing: (b: boolean) => void;
  busy: boolean;
  onSave: (body: BannerForm) => void;
  onToggle: (b: ContentBannerView) => void;
}) {
  return (
    <section className="ct-panel">
      <div className="ct-panel__head">
        <h2 className="ct-panel__title">بنرها ({items.length})</h2>
        <button
          className="ct-btn"
          type="button"
          onClick={() => {
            setEditing(!editing);
            if (!editing) setForm(emptyBanner);
          }}
        >
          {editing ? "بستن فرم" : "+ بنر جدید"}
        </button>
      </div>

      {editing && (
        <form
          className="ct-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(form);
          }}
        >
          <div className="ct-grid">
            <label className="ct-field">
              <span>کلید (یکتا)</span>
              <input value={form.slotKey} onChange={(e) => setForm({ ...form, slotKey: e.target.value })} required dir="ltr" />
            </label>
            <label className="ct-field">
              <span>عنوان</span>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </label>
            <label className="ct-field ct-field--wide">
              <span>سرنخ</span>
              <input value={form.lead} onChange={(e) => setForm({ ...form, lead: e.target.value })} required />
            </label>
            <label className="ct-field">
              <span>متن دکمه</span>
              <input value={form.cta} onChange={(e) => setForm({ ...form, cta: e.target.value })} required />
            </label>
            <label className="ct-field">
              <span>لینک</span>
              <input value={form.href} onChange={(e) => setForm({ ...form, href: e.target.value })} required dir="ltr" />
            </label>
            <label className="ct-field">
              <span>تصویر دسکتاپ</span>
              <input value={form.desktop} onChange={(e) => setForm({ ...form, desktop: e.target.value })} required dir="ltr" />
            </label>
            <label className="ct-field">
              <span>تصویر موبایل</span>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required dir="ltr" />
            </label>
            <label className="ct-field ct-field--wide">
              <span>متن جایگزین تصویر</span>
              <input value={form.alt} onChange={(e) => setForm({ ...form, alt: e.target.value })} required />
            </label>
          </div>
          <button className="ct-btn ct-btn--primary" type="submit" disabled={busy}>
            {form.id ? "ذخیره تغییرات" : "افزودن بنر"}
          </button>
        </form>
      )}

      <div className="ct-table-wrap" role="table" aria-label="بنرها">
        <div className="ct-row ct-row--head" role="row">
          <span role="columnheader">کلید</span>
          <span role="columnheader">عنوان</span>
          <span role="columnheader">لینک</span>
          <span role="columnheader">وضعیت</span>
          <span role="columnheader">عملیات</span>
        </div>
        {items.map((b) => (
          <div key={b.id} className="ct-row" role="row">
            <span role="cell" dir="ltr" className="ct-cell--muted">
              {b.slotKey}
            </span>
            <span role="cell" className="ct-cell--title">
              {b.title}
            </span>
            <span role="cell" dir="ltr" className="ct-cell--muted">
              {b.href}
            </span>
            <span role="cell">
              <em className={b.isActive ? "ct-live" : "ct-off"}>{b.isActive ? "فعال" : "غیرفعال"}</em>
            </span>
            <span role="cell" className="ct-cell--actions">
              <button
                className="ct-btn ct-btn--sm"
                type="button"
                onClick={() => {
                  setForm({
                    id: b.id,
                    slotKey: b.slotKey,
                    title: b.title,
                    lead: b.lead,
                    cta: b.cta,
                    href: b.href,
                    desktop: b.desktop,
                    mobile: b.mobile,
                    alt: b.alt,
                  });
                  setEditing(true);
                }}
              >
                ویرایش
              </button>
              <button className="ct-btn ct-btn--sm ct-btn--soft" type="button" onClick={() => onToggle(b)}>
                {b.isActive ? "غیرفعال کن" : "فعال کن"}
              </button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Featured plans ───────────────────────────────────────────────────────

function FeaturedTab({
  items,
  form,
  setForm,
  editing,
  setEditing,
  busy,
  onSave,
  onToggle,
  onRemove,
}: {
  items: ContentFeaturedView[];
  form: FeaturedForm;
  setForm: (f: FeaturedForm) => void;
  editing: boolean;
  setEditing: (b: boolean) => void;
  busy: boolean;
  onSave: (body: FeaturedForm) => void;
  onToggle: (f: ContentFeaturedView) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <section className="ct-panel">
      <div className="ct-panel__head">
        <h2 className="ct-panel__title">پلن‌های ویژه ({items.length})</h2>
        <button
          className="ct-btn"
          type="button"
          onClick={() => {
            setEditing(!editing);
            if (!editing) setForm(emptyFeatured);
          }}
        >
          {editing ? "بستن فرم" : "+ پلن ویژه"}
        </button>
      </div>

      {editing && (
        <form
          className="ct-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(form);
          }}
        >
          <div className="ct-grid">
            <label className="ct-field">
              <span>شناسهٔ پلن</span>
              <input value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })} required dir="ltr" />
            </label>
            <label className="ct-field ct-field--wide">
              <span>دلیل پیشنهاد (توضیح‌پذیر)</span>
              <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </label>
          </div>
          <button className="ct-btn ct-btn--primary" type="submit" disabled={busy}>
            {form.id ? "ذخیره تغییرات" : "پین کردن پلن"}
          </button>
        </form>
      )}

      <div className="ct-table-wrap" role="table" aria-label="پلن‌های ویژه">
        <div className="ct-row ct-row--head" role="row">
          <span role="columnheader">شناسهٔ پلن</span>
          <span role="columnheader">دلیل پیشنهاد</span>
          <span role="columnheader">وضعیت</span>
          <span role="columnheader">عملیات</span>
        </div>
        {items.map((f) => (
          <div key={f.id} className="ct-row" role="row">
            <span role="cell" dir="ltr" className="ct-cell--muted">
              {f.planId}
            </span>
            <span role="cell" className="ct-cell--title">
              {f.reason ?? "—"}
            </span>
            <span role="cell">
              <em className={f.isActive ? "ct-live" : "ct-off"}>{f.isActive ? "فعال" : "غیرفعال"}</em>
            </span>
            <span role="cell" className="ct-cell--actions">
              <button
                className="ct-btn ct-btn--sm"
                type="button"
                onClick={() => {
                  setForm({ id: f.id, planId: f.planId, reason: f.reason ?? "" });
                  setEditing(true);
                }}
              >
                ویرایش
              </button>
              <button className="ct-btn ct-btn--sm ct-btn--soft" type="button" onClick={() => onToggle(f)}>
                {f.isActive ? "غیرفعال کن" : "فعال کن"}
              </button>
              <button className="ct-btn ct-btn--sm ct-btn--danger" type="button" onClick={() => onRemove(f.id)}>
                حذف
              </button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
