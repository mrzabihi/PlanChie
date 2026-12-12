"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * MagazineAdmin — the editorial side of the slice: review queue, publish,
 * showcase placement, and the conversion report. Everything is gated
 * server-side (page + every API route); this UI just presents the flow.
 */

interface StaffArticle {
  id: string;
  slug: string;
  title: string;
  lead: string | null;
  bodyHtml: string;
  status: string;
  world: string | null;
  authorLabel: string | null;
  publishedAt: string | null;
  versionNo: number;
  reviewNote: string | null;
  pendingReview: boolean;
}

interface Slot {
  slotKey: string;
  articleId: string;
  articleSlug: string;
  articleTitle: string;
  priority: number;
}

interface Report {
  articleId: string;
  uniqueReaders: number;
  draftCreators: number;
  planPublishers: number;
  conversionRatePct: number | null;
  windowDays: number;
  windowComplete: boolean;
  note: string | null;
}

const STATUS_FA: Record<string, string> = {
  draft: "پیش‌نویس",
  submitted: "در انتظار بررسی",
  needs_revision: "نیاز به اصلاح",
  approved: "تأیید شده",
  published: "منتشر شده",
  stopped: "متوقف شده",
};

const SLOT_FA: Record<string, string> = {
  hero: "پیشنهاد سردبیر (اصلی)",
  companion_1: "همراه ۱",
  companion_2: "همراه ۲",
};

type Tab = "queue" | "publish" | "showcase" | "report";

export function MagazineAdmin({ isDev }: { isDev: boolean }) {
  const [tab, setTab] = useState<Tab>("queue");
  const [queue, setQueue] = useState<StaffArticle[]>([]);
  const [staff, setStaff] = useState<StaffArticle[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [slotChoice, setSlotChoice] = useState<Record<string, string>>({});

  const flash = (kind: "ok" | "err", text: string) => setNotice({ kind, text });

  const loadQueue = useCallback(async () => {
    try {
      const res = await fetch("/api/magazine/review-queue");
      const data = (await res.json()) as { ok?: boolean; items?: StaffArticle[] };
      if (res.ok && data.items) setQueue(data.items);
    } catch {
      /* stale read is fine */
    }
  }, []);

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch("/api/magazine/staff");
      const data = (await res.json()) as { ok?: boolean; items?: StaffArticle[] };
      if (res.ok && data.items) setStaff(data.items);
    } catch {
      /* stale read is fine */
    }
  }, []);

  const loadSlots = useCallback(async () => {
    try {
      const res = await fetch("/api/magazine/showcase");
      const data = (await res.json()) as { ok?: boolean; items?: Slot[] };
      if (res.ok && data.items) {
        setSlots(data.items);
        setSlotChoice(Object.fromEntries(data.items.map((s) => [s.slotKey, s.articleId])));
      }
    } catch {
      /* stale read is fine */
    }
  }, []);

  useEffect(() => {
    void loadQueue();
    void loadStaff();
    void loadSlots();
    setNotice(null);
  }, [tab, loadQueue, loadStaff, loadSlots]);

  const act = async (url: string, body?: unknown) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; message_fa?: string };
      if (!res.ok) {
        flash("err", data.message_fa ?? "عملیات ناموفق بود.");
        setBusy(false);
        return false;
      }
      flash("ok", "انجام شد.");
      await Promise.all([loadQueue(), loadStaff(), loadSlots()]);
      setBusy(false);
      return true;
    } catch {
      flash("err", "ارتباط با سرور برقرار نشد.");
      setBusy(false);
      return false;
    }
  };

  const decisionFor = useCallback(
    async (id: string, decision: "approve" | "needs_revision" | "reject", reviewNote?: string) => {
      const ok = await act(`/api/magazine/articles/${id}/review`, { decision, reviewNote });
      if (ok) flash("ok", decision === "approve" ? "تأیید شد." : decision === "reject" ? "رد شد." : "برای اصلاح برگشت.");
    },
    [act],
  );

  const publishArticle = async (id: string) => {
    const res = await act(`/api/magazine/articles/${id}/publish`, {});
    void res;
  };

  const saveSlot = async (slotKey: string) => {
    const articleId = slotChoice[slotKey];
    if (!articleId) return;
    await act("/api/magazine/showcase", { slotKey, articleId, priority: 100 });
  };

  const published = useMemo(() => staff.filter((a) => a.status === "published"), [staff]);
  const approved = useMemo(() => staff.filter((a) => a.status === "approved"), [staff]);

  return (
    <div className="adm container">
      <header className="adm-head">
        <h1 className="adm-title">مدیریت مجله</h1>
        <p className="adm-sub">
          صف بررسی ← انتشار ← ویترین ← گزارش تبدیل. مجوزها سمت سرور اعمال می‌شوند.
        </p>
        {isDev ? (
          <p className="adm-devhint">حالت توسعه — ورود دمو: ۰۹۱۲۱۱۱۱۰۰۱ سردبیر / ۰۹۱۲۱۱۱۱۰۰۲ مدیر / ۰۹۱۲۱۱۱۱۰۰۳ نویسنده، کد یکبارمصرف ۴۰۵۴۰۵.</p>
        ) : null}
      </header>

      <nav className="adm-tabs" role="tablist" aria-label="بخش‌های مدیریت مجله">
        {(
          [
            ["queue", "صف بررسی", queue.length],
            ["publish", "انتشار", approved.length],
            ["showcase", "ویترین", slots.length],
            ["report", "گزارش تبدیل", published.length],
          ] as [Tab, string, number][]
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`adm-tab${tab === key ? " is-active" : ""}`}
            onClick={() => {
              setTab(key);
              setNotice(null);
            }}
          >
            {label}
            <span className="adm-tab__count">{count}</span>
          </button>
        ))}
      </nav>

      {notice ? (
        <p className={`adm-notice adm-notice--${notice.kind}`} role="status">
          {notice.text}
        </p>
      ) : null}

      {tab === "queue" ? (
        <section className="adm-panel" aria-label="صف بررسی">
          {queue.length === 0 ? (
            <p className="subtle">صف بررسی خالی است.</p>
          ) : (
            queue.map((a) => (
              <QueueItem
                key={a.id}
                article={a}
                busy={busy}
                onApprove={() => void decisionFor(a.id, "approve")}
                onReject={() => void decisionFor(a.id, "reject")}
                onRevise={(note) => void decisionFor(a.id, "needs_revision", note)}
              />
            ))
          )}
        </section>
      ) : null}

      {tab === "publish" ? (
        <section className="adm-panel" aria-label="انتشار">
          {approved.length === 0 ? (
            <p className="subtle">مطلبی منتظر انتشار نیست.</p>
          ) : (
            approved.map((a) => (
              <div key={a.id} className="adm-row">
                <div className="adm-row__main">
                  <span className="adm-tag">{STATUS_FA[a.status]}</span>
                  <strong>{a.title}</strong>
                  <span className="subtle">
                    {a.authorLabel ?? "—"} · نسخهٔ {a.versionNo}
                  </span>
                </div>
                <button type="button" className="btn btn--sm" disabled={busy} onClick={() => void publishArticle(a.id)}>
                  انتشار
                </button>
              </div>
            ))
          )}
          {published.filter((a) => a.pendingReview).length > 0 ? (
            <>
              <h2 className="adm-panel-title">نسخهٔ جدید در انتظار انتشار</h2>
              {published
                .filter((a) => a.pendingReview)
                .map((a) => (
                  <div key={a.id} className="adm-row">
                    <div className="adm-row__main">
                      <span className="adm-tag adm-tag--pending">نسخهٔ جدید</span>
                      <strong>{a.title}</strong>
                      <span className="subtle">نسخهٔ {a.versionNo} در انتظار جایگزینی نسخهٔ زنده</span>
                    </div>
                    <button type="button" className="btn btn--sm" disabled={busy} onClick={() => void publishArticle(a.id)}>
                      انتشار نسخهٔ جدید
                    </button>
                  </div>
                ))}
            </>
          ) : null}
        </section>
      ) : null}

      {tab === "showcase" ? (
        <section className="adm-panel" aria-label="ویترین">
          {(["hero", "companion_1", "companion_2"] as const).map((key) => (
            <div key={key} className="adm-row">
              <div className="adm-row__main">
                <strong>{SLOT_FA[key] ?? key}</strong>
                <select
                  value={slotChoice[key] ?? ""}
                  onChange={(e) => setSlotChoice((prev) => ({ ...prev, [key]: e.target.value }))}
                >
                  <option value="">— انتخاب مطلب منتشرشده —</option>
                  {published.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn btn--sm" disabled={busy} onClick={() => void saveSlot(key)}>
                جای‌گذاری
              </button>
            </div>
          ))}
          <p className="subtle">ویترین عمومی در <code>/magazine</code> همین جای‌گذاری را نشان می‌دهد.</p>
        </section>
      ) : null}

      {tab === "report" ? <ReportPanel published={published} /> : null}
    </div>
  );
}

function QueueItem({
  article,
  busy,
  onApprove,
  onRevise,
  onReject,
}: {
  article: StaffArticle;
  busy: boolean;
  onApprove: () => void;
  onRevise: (note: string) => void;
  onReject: () => void;
}) {
  const [note, setNote] = useState("");
  return (
    <article className="adm-item">
      <div className="adm-item__head">
        <span className="adm-tag">{STATUS_FA[article.status] ?? article.status}</span>
        {article.pendingReview ? <span className="adm-tag adm-tag--pending">نسخهٔ جدید</span> : null}
        <span className="hint">
          {article.authorLabel ?? "—"} · {article.world ?? "بدون جهان"} · نسخهٔ {article.versionNo}
        </span>
      </div>
      <h2 className="adm-item__title">{article.title}</h2>
      {article.lead ? <p className="adm-item__lead">{article.lead}</p> : null}
      <details className="adm-item__body">
        <summary>خواندن متن</summary>
        <div
          className="mgz-body"
          // Server-sanitized at write time (allowlist tokenizer + XSS suite).
          dangerouslySetInnerHTML={{ __html: article.bodyHtml }}
        />
      </details>
      <div className="adm-item__actions">
        <textarea
          className="adm-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="یادداشت برای نویسنده (در صورت نیاز به اصلاح الزامی است)"
          aria-label="یادداشت داور"
        />
        <div className="adm-item__buttons">
          <button type="button" className="btn btn--sm" disabled={busy} onClick={onApprove}>
            تأیید
          </button>
          <button
            type="button"
            className="btn btn--sm btn--soft"
            disabled={busy}
            onClick={() => {
              if (!note.trim()) return;
              onRevise(note.trim());
              setNote("");
            }}
          >
            نیاز به اصلاح
          </button>
          <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={onReject}>
            رد
          </button>
        </div>
      </div>
      {article.reviewNote ? (
        <p className="adm-reviewnote">
          <strong>یادداشت قبلی:</strong> {article.reviewNote}
        </p>
      ) : null}
    </article>
  );
}

function ReportPanel({ published }: { published: StaffArticle[] }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setReports([]);
    if (published.length === 0) return;
    let cancelled = false;
    setLoading(true);
    void Promise.all(
      published.map(async (a) => {
        const res = await fetch(`/api/magazine/articles/${a.id}/report`);
        const data = (await res.json()) as { ok?: boolean } & Report;
        return data;
      }),
    )
      .then((all) => {
        if (!cancelled) setReports(all.filter((r) => typeof r.articleId === "string"));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [published]);

  if (loading) return <p className="subtle">در حال محاسبهٔ گزارش…</p>;
  if (reports.length === 0) return <p className="subtle">مطلب منتشرشده‌ای برای گزارش نیست.</p>;

  const byId = new Map(published.map((a) => [a.id, a.title]));

  return (
    <section className="adm-panel" aria-label="گزارش تبدیل">
      <table className="adm-table">
        <thead>
          <tr>
            <th>مطلب</th>
            <th>خوانندهٔ یکتا</th>
            <th>سازندهٔ پیش‌نویس</th>
            <th>منتشرکنندهٔ پلن</th>
            <th>نرخ تبدیل</th>
            <th>پنجره</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((r) => (
            <tr key={r.articleId}>
              <td>{byId.get(r.articleId) ?? r.articleId}</td>
              <td>{r.uniqueReaders}</td>
              <td>{r.draftCreators}</td>
              <td>{r.planPublishers}</td>
              <td>{r.conversionRatePct === null ? "—" : `${r.conversionRatePct}٪`}</td>
              <td>
                {r.windowDays} روز
                {r.windowComplete ? "" : " (ناقص)"}
                {r.note ? <span className="hint"> {r.note}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="subtle">متریک خوانندهٔ یکتا فعلاً از رویدادهای پلن‌ساز برآورد می‌شود؛ خط‌لولهٔ کامل رویداد مطالعه در فاز R3.</p>
    </section>
  );
}