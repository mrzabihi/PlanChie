"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * MemoryStudio — the member side of the memory slice (spec §7).
 * Private-first: save is always private. Publishing is a SEPARATE, consented
 * action: the owner sees the exact public version, must check explicit
 * consent, and can revoke it later. Editing the private copy never touches the
 * consented public snapshot.
 *
 * Photos are private-first too: an uploaded photo joins the private media list
 * only. On submit the owner explicitly picks which photos go into the public
 * snapshot. Revoking consent closes the public page, the original photo, the
 * thumbnail, and any old link at once.
 */

interface MemoryMedia {
  kind: string;
  url: string;
}

interface MyMemory {
  id: string;
  title: string;
  body: string;
  media: MemoryMedia[];
  planId: string | null;
  audience: string;
  status: string;
  publicTitle: string | null;
  publicBody: string | null;
  consentVersionNo: number;
  publishedAt: string | null;
  /** RG02 — server-resolved sticker URL for the linked plan, or null. */
  artSrc?: string | null;
}

const STATUS_FA: Record<string, string> = {
  private: "خصوصی",
  submitted: "در انتظار بررسی",
  published: "منتشر شده",
  rejected: "رد شده",
  revoked: "رضایت لغو شده",
};

const AUDIENCES = [
  { id: "me", label: "فقط من" },
  { id: "friends", label: "دوستان" },
  { id: "plan", label: "اعضای پلن مشترک" },
  { id: "group", label: "گروه مجاز" },
];

function audienceLabel(audience: string): string {
  return AUDIENCES.find((a) => a.id === audience)?.label ?? audience;
}

function thumbUrl(url: string): string {
  return `${url}?variant=thumb`;
}

interface SubmitPanel {
  id: string;
  pubTitle: string;
  pubBody: string;
  consent: boolean;
  selectedMedia: string[];
}

export function MemoryStudio() {
  const [memories, setMemories] = useState<MyMemory[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [submitPanel, setSubmitPanel] = useState<SubmitPanel | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("me");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/magazine/memories/mine");
      const data = (await res.json()) as { ok?: boolean; items?: MyMemory[] };
      if (res.ok && data.items) {
        setMemories(data.items);
        return;
      }
      setNotice({ kind: "err", text: "بارگذاری خاطره‌ها ناموفق بود" });
    } catch {
      setNotice({ kind: "err", text: "ارتباط با سرور برقرار نشد" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const request = useCallback(
    async (url: string, method: "POST" | "PATCH", body?: unknown) => {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; message_fa?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: data.message_fa ?? "عملیات ناموفق بود" });
        return null;
      }
      return data;
    },
    [],
  );

  const save = async () => {
    if (!title.trim() || !body.trim()) {
      setNotice({ kind: "err", text: "عنوان و متن خاطره را پر کن" });
      return;
    }
    setBusy(true);
    if (editing) {
      const result = await request(`/api/magazine/memories/${editing}`, "PATCH", {
        title: title.trim(),
        body: body.trim(),
        audience,
      });
      if (result) {
        setNotice({ kind: "ok", text: "نسخهٔ خصوصی ذخیره شد؛ نسخهٔ عمومی تغییر نکرد" });
        setEditing(null);
      }
    } else {
      const result = await request("/api/magazine/memories", "POST", {
        title: title.trim(),
        body: body.trim(),
        audience,
      });
      if (result) {
        setNotice({ kind: "ok", text: "خاطره به‌صورت خصوصی ذخیره شد" });
      }
    }
    setTitle("");
    setBody("");
    setAudience("me");
    await load();
    setBusy(false);
  };

  const uploadPhoto = async (memoryId: string, file: File) => {
    setUploading(memoryId);
    setNotice(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/magazine/memories/${memoryId}/media`, {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as { ok?: boolean; message_fa?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: data.message_fa ?? "بارگذاری عکس ناموفق بود" });
      } else {
        setNotice({ kind: "ok", text: "عکس به نسخهٔ خصوصی اضافه شد" });
      }
    } catch {
      setNotice({ kind: "err", text: "ارتباط با سرور برقرار نشد" });
    }
    await load();
    setUploading(null);
  };

  const removePhoto = async (memoryId: string, url: string) => {
    const mediaId = url.split("/").pop() ?? "";
    if (!mediaId) return;
    setBusy(true);
    const res = await fetch(`/api/magazine/memories/${memoryId}/media/${mediaId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setNotice({ kind: "ok", text: "عکس حذف شد" });
    } else {
      setNotice({ kind: "err", text: "حذف عکس ناموفق بود" });
    }
    await load();
    setBusy(false);
  };

  const edit = (m: MyMemory) => {
    setTitle(m.title);
    setBody(m.body);
    setAudience(m.audience);
    setEditing(m.id);
    setSubmitPanel(null);
    setNotice({ kind: "ok", text: "در حال ویرایش نسخهٔ خصوصی" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openSubmit = (m: MyMemory) => {
    setEditing(null);
    setSubmitPanel({
      id: m.id,
      pubTitle: m.publicTitle ?? m.title,
      pubBody: m.publicBody ?? m.body,
      consent: false,
      selectedMedia: [],
    });
  };

  const toggleMedia = (url: string) => {
    setSubmitPanel((prev) => {
      if (!prev) return prev;
      const has = prev.selectedMedia.includes(url);
      return {
        ...prev,
        selectedMedia: has
          ? prev.selectedMedia.filter((u) => u !== url)
          : [...prev.selectedMedia, url],
      };
    });
  };

  const submit = async () => {
    if (!submitPanel) return;
    if (!submitPanel.pubTitle.trim() || !submitPanel.pubBody.trim()) {
      setNotice({ kind: "err", text: "عنوان و متن عمومی را پر کن" });
      return;
    }
    if (!submitPanel.consent) {
      setNotice({ kind: "err", text: "برای انتشار، باید رضایت صریح را علامت بزنی" });
      return;
    }
    setBusy(true);
    const result = await request(`/api/magazine/memories/${submitPanel.id}/submit`, "POST", {
      publicTitle: submitPanel.pubTitle.trim(),
      publicBody: submitPanel.pubBody.trim(),
      publicMedia: submitPanel.selectedMedia.map((url) => ({ kind: "photo", url })),
      consent: true,
    });
    if (result) {
      setNotice({ kind: "ok", text: "نسخهٔ عمومی با رضایت تو ثبت شد و برای بررسی رفت" });
      setSubmitPanel(null);
    }
    await load();
    setBusy(false);
  };

  const revoke = async (id: string) => {
    if (!window.confirm("رضایت انتشار لغو شود؟ نسخهٔ عمومی از دسترس خارج می‌شود و نسخهٔ خصوصی می‌ماند")) {
      return;
    }
    setBusy(true);
    const result = await request(`/api/magazine/memories/${id}/revoke`, "POST");
    if (result) setNotice({ kind: "ok", text: "رضایت لغو شد؛ نسخهٔ عمومی دیگر نمایش داده نمی‌شود" });
    await load();
    setBusy(false);
  };

  const canSubmit = (m: MyMemory) =>
    m.status === "private" || m.status === "rejected" || m.status === "published";
  const canRevoke = (m: MyMemory) => m.status === "published" || m.status === "submitted";

  return (
    <div className="mem container">
      <header className="mem-head">
        <h1 className="mem-title">استودیوی خاطره</h1>
        <p className="mem-sub">
          خاطره‌ات همیشه اول خصوصی ذخیره می‌شود. انتشار در مجله فقط با رضایت صریحِ خودت و جدا از
          ذخیره انجام می‌شود.
        </p>
      </header>

      {notice ? (
        <p className={`mem-notice mem-notice--${notice.kind}`} role="status">
          {notice.text}
        </p>
      ) : null}

      <div className="mem-grid">
        <form
          className="card mem-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h2 className="mem-form-title">{editing ? "ویرایش نسخهٔ خصوصی" : "خاطرهٔ تازه"}</h2>

          <div className="field">
            <label htmlFor="mTitle">عنوان</label>
            <input
              id="mTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: اولین بار که رفتم…"
              maxLength={160}
            />
          </div>

          <div className="field">
            <label htmlFor="mBody">متن خاطره</label>
            <textarea
              id="mBody"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={7}
              placeholder="چه شد؟ چه حسی داشتی؟"
            />
          </div>

          <div className="field">
            <label htmlFor="mAudience">مخاطب (محدودهٔ خصوصی)</label>
            <select id="mAudience" value={audience} onChange={(e) => setAudience(e.target.value)}>
              {AUDIENCES.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
            <p className="hint">انتشار عمومی از اینجا انجام نمی‌شود؛ گزینهٔ «ارسال برای انتشار» را ببین.</p>
          </div>

          <div className="mem-actions">
            <button type="submit" className="btn btn--lg" disabled={busy}>
              {busy ? "در حال ذخیره…" : editing ? "ذخیرهٔ تغییرات" : "ذخیرهٔ خصوصی"}
            </button>
            {editing ? (
              <button
                type="button"
                className="btn btn--lg btn--ghost"
                onClick={() => {
                  setEditing(null);
                  setTitle("");
                  setBody("");
                  setAudience("me");
                }}
              >
                انصراف
              </button>
            ) : null}
          </div>
        </form>

        <section className="mem-list" aria-labelledby="mem-list-title">
          <h2 id="mem-list-title" className="mem-list-title">
            خاطره‌های من <span className="hint">{memories.length}</span>
          </h2>

          {memories.length === 0 ? (
            <p className="subtle">هنوز خاطره‌ای ننوشته‌ای.</p>
          ) : (
            memories.map((m) => (
              <article key={m.id} className="mem-item">
                {m.artSrc ? (
                  <img
                    src={m.artSrc}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="sticker-thumb"
                    style={{ width: 44, height: 44 }}
                  />
                ) : null}
                <div className="mem-item__row">
                  <span className={`mem-badge mem-badge--${m.status}`}>
                    {STATUS_FA[m.status] ?? m.status}
                  </span>
                  <span className="hint">مخاطب: {audienceLabel(m.audience)}</span>
                  {m.consentVersionNo > 0 ? (
                    <span className="hint">رضایت نسخهٔ {m.consentVersionNo}</span>
                  ) : null}
                </div>
                <h3 className="mem-item__title">{m.title}</h3>
                <p className="mem-item__body">{m.body}</p>

                {m.media.length > 0 ? (
                  <ul className="mem-media" aria-label="عکس‌های خاطره">
                    {m.media.map((media) => (
                      <li key={media.url} className="mem-media__item">
                        <img
                          className="mem-media__img"
                          src={thumbUrl(media.url)}
                          alt=""
                          loading="lazy"
                        />
                        <button
                          type="button"
                          className="mem-media__remove"
                          disabled={busy}
                          onClick={() => void removePhoto(m.id, media.url)}
                          aria-label="حذف عکس"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <label className="mem-upload">
                  <span>{uploading === m.id ? "در حال بارگذاری…" : "افزودن عکس"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    disabled={uploading === m.id || busy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadPhoto(m.id, file);
                      e.target.value = "";
                    }}
                  />
                </label>

                {submitPanel?.id === m.id ? (
                  <div className="mem-submit">
                    <h4 className="mem-submit-title">ارسال برای انتشار در مجله</h4>
                    <p className="mem-submit-note">
                      این نسخهٔ عمومی است. نام‌ها، موقعیت دقیق و جزئیات شخصی را حذف کن؛ این متن
                      بعد از تأیید، عمومی دیده می‌شود.
                    </p>
                    <div className="field">
                      <label htmlFor={`pubTitle-${m.id}`}>عنوان عمومی</label>
                      <input
                        id={`pubTitle-${m.id}`}
                        value={submitPanel.pubTitle}
                        onChange={(e) => setSubmitPanel({ ...submitPanel, pubTitle: e.target.value })}
                        maxLength={160}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`pubBody-${m.id}`}>متن عمومی</label>
                      <textarea
                        id={`pubBody-${m.id}`}
                        value={submitPanel.pubBody}
                        onChange={(e) => setSubmitPanel({ ...submitPanel, pubBody: e.target.value })}
                        rows={5}
                      />
                    </div>
                    {m.media.length > 0 ? (
                      <fieldset className="mem-pick">
                        <legend>کدام عکس‌ها عمومی شوند؟</legend>
                        {m.media.map((media) => (
                          <label key={media.url} className="mem-pick__item">
                            <input
                              type="checkbox"
                              checked={submitPanel.selectedMedia.includes(media.url)}
                              onChange={() => toggleMedia(media.url)}
                            />
                            <img
                              className="mem-pick__img"
                              src={thumbUrl(media.url)}
                              alt=""
                              loading="lazy"
                            />
                          </label>
                        ))}
                      </fieldset>
                    ) : null}
                    <label className="mem-consent">
                      <input
                        type="checkbox"
                        checked={submitPanel.consent}
                        onChange={(e) => setSubmitPanel({ ...submitPanel, consent: e.target.checked })}
                      />
                      <span>نسخهٔ عمومی را خواندم و با انتشار آن رضایت صریح دارم</span>
                    </label>
                    <div className="mem-actions">
                      <button
                        type="button"
                        className="btn btn--sm"
                        disabled={busy}
                        onClick={() => void submit()}
                      >
                        ارسال با رضایت
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={() => setSubmitPanel(null)}
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="mem-item__actions">
                  <button type="button" className="btn btn--sm btn--soft" onClick={() => edit(m)}>
                    ویرایش
                  </button>
                  {canSubmit(m) ? (
                    <button type="button" className="btn btn--sm" onClick={() => openSubmit(m)}>
                      ارسال برای انتشار
                    </button>
                  ) : null}
                  {canRevoke(m) ? (
                    <button
                      type="button"
                      className="btn btn--sm btn--danger"
                      onClick={() => void revoke(m.id)}
                    >
                      لغو رضایت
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
