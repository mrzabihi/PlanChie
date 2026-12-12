"use client";

import { useCallback, useEffect, useState } from "react";
import { WORLDS } from "@/lib/worlds";

/**
 * WriteStudio — the author side of the magazine slice.
 * Create → submit for review → see the reviewer's note → edit & resubmit.
 * Editing a PUBLISHED article creates a new version that waits for review
 * while the live version keeps serving (spec §7).
 */

interface MyArticle {
  id: string;
  slug: string;
  title: string;
  lead: string | null;
  bodyHtml: string;
  status: string;
  world: string | null;
  readingMinutes: number | null;
  planIdeaTitle: string | null;
  planIdeaDescription: string | null;
  reviewNote: string | null;
  pendingReview: boolean;
  publishedAt: string | null;
  versionNo: number;
}

const STATUS_FA: Record<string, string> = {
  draft: "پیش‌نویس",
  submitted: "در انتظار بررسی",
  needs_revision: "نیاز به اصلاح",
  approved: "تأیید شده",
  published: "منتشر شده",
  stopped: "متوقف شده",
};

function parasToHtml(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p}</p>`)
    .join("");
}

function htmlToParas(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h2|h3|h4|blockquote|li)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function freshSlug(): string {
  return `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function WriteStudio() {
  const [articles, setArticles] = useState<MyArticle[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  // New-article form state.
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState(freshSlug());
  const [world, setWorld] = useState(WORLDS[0]?.id ?? "");
  const [lead, setLead] = useState("");
  const [body, setBody] = useState("");
  const [readingMinutes, setReadingMinutes] = useState("5");
  const [ideaTitle, setIdeaTitle] = useState("");
  const [ideaDesc, setIdeaDesc] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/magazine/articles/mine");
      const data = (await res.json()) as { ok?: boolean; items?: MyArticle[] };
      if (res.ok && data.items) {
        setArticles(data.items);
        return;
      }
      setNotice({ kind: "err", text: "بارگذاری مطلب‌ها ناموفق بود." });
    } catch {
      setNotice({ kind: "err", text: "ارتباط با سرور برقرار نشد." });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const post = useCallback(async (url: string, body?: unknown) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json()) as { ok?: boolean; message_fa?: string; status?: string };
    if (!res.ok) {
      setNotice({ kind: "err", text: data.message_fa ?? "عملیات ناموفق بود." });
      return null;
    }
    return data;
  }, []);

  const patch = useCallback(async (url: string, body: unknown) => {
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as { ok?: boolean; message_fa?: string };
    if (!res.ok) {
      setNotice({ kind: "err", text: data.message_fa ?? "عملیات ناموفق بود." });
      return null;
    }
    return data;
  }, []);

  const saveDraft = async () => {
    if (!title.trim() || !body.trim()) {
      setNotice({ kind: "err", text: "عنوان و متن مطلب را پر کن." });
      return;
    }
    setBusy(true);
    const result = await post("/api/magazine/articles", {
      title: title.trim(),
      slug: slug.trim() || freshSlug(),
      lead: lead.trim() || undefined,
      bodyHtml: parasToHtml(body),
      world,
      contentType: "article",
      readingMinutes: readingMinutes ? Number.parseInt(readingMinutes, 10) : undefined,
      planIdeaTitle: ideaTitle.trim() || undefined,
      planIdeaDescription: ideaDesc.trim() || undefined,
    });
    if (result) {
      setNotice({ kind: "ok", text: "پیش‌نویس ذخیره شد. آن را برای بررسی بفرست." });
      setTitle("");
      setSlug(freshSlug());
      setLead("");
      setBody("");
      setIdeaTitle("");
      setIdeaDesc("");
      await load();
    }
    setBusy(false);
  };

  const submitForReview = async (id: string) => {
    setBusy(true);
    await post(`/api/magazine/articles/${id}/submit`, {});
    await load();
    setBusy(false);
  };

  const editArticle = (a: MyArticle) => {
    setTitle(a.title);
    setSlug(a.slug);
    setWorld(a.world ?? "");
    setLead(a.lead ?? "");
    setBody(htmlToParas(a.bodyHtml));
    setReadingMinutes(String(a.readingMinutes ?? 5));
    setIdeaTitle(a.planIdeaTitle ?? "");
    setIdeaDesc(a.planIdeaDescription ?? "");
    setNotice({
      kind: "ok",
      text: a.status === "published" ? "این مطلب منتشر شده؛ ویرایش، یک نسخهٔ جدید برای بررسی می‌سازد." : "در حال ویرایش.",
    });
    document.getElementById("studio-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const saveEdit = async (id: string) => {
    setBusy(true);
    const result = await patch(`/api/magazine/articles/${id}`, {
      title: title.trim() || undefined,
      lead: lead.trim() || undefined,
      bodyHtml: body.trim() ? parasToHtml(body) : undefined,
      readingMinutes: readingMinutes ? Number.parseInt(readingMinutes, 10) : undefined,
      planIdeaTitle: ideaTitle.trim() || undefined,
      planIdeaDescription: ideaDesc.trim() || undefined,
      world: world || undefined,
    });
    if (result) {
      setNotice({ kind: "ok", text: "تغییرات ذخیره شد." });
      setEditing(null);
      await load();
    }
    setBusy(false);
  };

  return (
    <div className="studio container">
      <header className="studio-head">
        <h1 className="studio-title">استودیوی نویسنده</h1>
        <p className="studio-sub">
          مطلبت را بنویس، برای بررسی بفرست؛ بعد از تأیید سردبیر، در مجله منتشر می‌شود.
        </p>
      </header>

      {notice ? (
        <p className={`studio-notice studio-notice--${notice.kind}`} role="status">
          {notice.text}
        </p>
      ) : null}

      <div className="studio-grid">
        <form
          id="studio-form"
          className="card studio-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (editing) void saveEdit(editing);
            else void saveDraft();
          }}
        >
          <h2 className="studio-form-title">{editing ? "ویرایش مطلب" : "مطلب تازه"}</h2>

          <div className="field">
            <label htmlFor="sTitle">عنوان</label>
            <input
              id="sTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: سه قدم‌زدن کوتاه در تهران"
              maxLength={160}
            />
          </div>

          <div className="field">
            <label htmlFor="sSlug">
              نامک (آدرس مطلب) <span className="hint">فقط حروف انگلیسی و خط تیره</span>
            </label>
            <input
              id="sSlug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="three-short-walks"
              dir="ltr"
            />
          </div>

          <div className="field">
            <label htmlFor="sWorld">جهان تجربه</label>
            <select id="sWorld" value={world} onChange={(e) => setWorld(e.target.value)}>
              {WORLDS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="sLead">لید (خلاصهٔ یک‌خطی)</label>
            <input
              id="sLead"
              value={lead}
              onChange={(e) => setLead(e.target.value)}
              placeholder="یک جمله که خواننده را نگه دارد."
              maxLength={400}
            />
          </div>

          <div className="field">
            <label htmlFor="sBody">
              متن مطلب
              <span className="hint">پاراگراف‌ها را با یک خط خالی جدا کن.</span>
            </label>
            <textarea
              id="sBody"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={10}
              placeholder={"تجربه از کجا شروع شد؟\n\nچه مسیری را پیشنهاد می‌کنی؟\n\nخواننده با کدام پلن ادامه می‌دهد؟"}
            />
          </div>

          <div className="field">
            <label htmlFor="sMinutes">زمان مطالعه (دقیقه)</label>
            <input
              id="sMinutes"
              type="number"
              min={1}
              max={120}
              value={readingMinutes}
              onChange={(e) => setReadingMinutes(e.target.value)}
            />
          </div>

          <fieldset className="field studio-idea">
            <legend>ایدهٔ پلن (اختیاری)</legend>
            <label htmlFor="sIdeaTitle">عنوان ایده</label>
            <input
              id="sIdeaTitle"
              value={ideaTitle}
              onChange={(e) => setIdeaTitle(e.target.value)}
              placeholder="مثلاً: پیاده‌روی عصرگاهی در خیابان ولیعصر"
              maxLength={120}
            />
            <label htmlFor="sIdeaDesc">شرح ایده</label>
            <textarea
              id="sIdeaDesc"
              value={ideaDesc}
              onChange={(e) => setIdeaDesc(e.target.value)}
              rows={3}
              placeholder="از این مطلب چه پلنی می‌توان ساخت؟"
              maxLength={1000}
            />
          </fieldset>

          <div className="studio-actions">
            <button type="submit" className="btn btn--lg" disabled={busy}>
              {busy ? "در حال ذخیره…" : editing ? "ذخیرهٔ تغییرات" : "ذخیرهٔ پیش‌نویس"}
            </button>
            {editing ? (
              <button
                type="button"
                className="btn btn--lg btn--ghost"
                onClick={() => {
                  setEditing(null);
                  setNotice(null);
                }}
              >
                انصراف
              </button>
            ) : null}
          </div>
        </form>

        <section className="studio-list" aria-labelledby="studio-list-title">
          <h2 id="studio-list-title" className="studio-list-title">
            مطلب‌های من <span className="hint">{articles.length}</span>
          </h2>

          {articles.length === 0 ? (
            <p className="subtle">هنوز مطلبی ننوشته‌ای.</p>
          ) : (
            articles.map((a) => (
              <article key={a.id} className="studio-item">
                <div className="studio-item__row">
                  <span className={`studio-badge studio-badge--${a.status}`}>
                    {STATUS_FA[a.status] ?? a.status}
                  </span>
                  {a.pendingReview ? (
                    <span className="studio-badge studio-badge--pending">نسخهٔ جدید در انتظار بررسی</span>
                  ) : null}
                  <span className="hint">نسخهٔ {a.versionNo}</span>
                </div>
                <h3 className="studio-item__title">{a.title}</h3>
                {a.lead ? <p className="studio-item__lead">{a.lead}</p> : null}
                {a.reviewNote ? (
                  <p className="studio-reviewnote">
                    <strong>یادداشت داور:</strong> {a.reviewNote}
                  </p>
                ) : null}
                <div className="studio-item__actions">
                  <button type="button" className="btn btn--sm btn--soft" onClick={() => editArticle(a)}>
                    ویرایش
                  </button>
                  {a.status === "draft" || a.status === "needs_revision" ? (
                    <button
                      type="button"
                      className="btn btn--sm"
                      disabled={busy}
                      onClick={() => void submitForReview(a.id)}
                    >
                      ارسال برای بررسی
                    </button>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}