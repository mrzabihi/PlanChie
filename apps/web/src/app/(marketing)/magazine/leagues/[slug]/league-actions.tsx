"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { MyLeagueView } from "@planchie/core";

type Mission = { id: string; title: string; points: number };

const STATUS_FA: Record<string, string> = {
  pending: "در انتظار داوری",
  approved: "تأیید شد",
  rejected: "رد شد",
};

async function postJson(
  url: string,
  body: unknown,
): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) };
}

export default function LeagueActions({
  leagueId,
  slug,
  missions,
}: {
  leagueId: string;
  slug: string;
  missions: Mission[];
}) {
  const [state, setState] = useState<"loading" | "guest" | "ready">("loading");
  const [mine, setMine] = useState<MyLeagueView | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ missionId: missions[0]?.id ?? "", title: "", payload: "" });

  const load = useCallback(async () => {
    const res = await fetch(`/api/magazine/leagues/${slug}/mine`);
    if (res.status === 401) {
      setState("guest");
      return;
    }
    const data = await res.json();
    setMine(data.view ?? null);
    setState("ready");
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const join = async () => {
    setBusy(true);
    setMessage(null);
    const r = await postJson("/api/magazine/leagues/join", { leagueId });
    setBusy(false);
    if (!r.ok) {
      setMessage(typeof r.json.message_fa === "string" ? r.json.message_fa : "خطا در عضویت");
      return;
    }
    await load();
  };

  const submit = async () => {
    if (!form.title.trim()) {
      setMessage("عنوان اثر لازم است");
      return;
    }
    setBusy(true);
    setMessage(null);
    const r = await postJson("/api/magazine/leagues/submit", {
      leagueId,
      missionId: form.missionId,
      title: form.title.trim(),
      publicPayload: form.payload.trim() || undefined,
      opKey: `ui-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    });
    setBusy(false);
    if (!r.ok) {
      setMessage(typeof r.json.message_fa === "string" ? r.json.message_fa : "خطا در ارسال اثر");
      return;
    }
    setMessage("اثر با موفقیت ثبت شد و به صف داوری رفت.");
    setForm((f) => ({ ...f, title: "", payload: "" }));
    await load();
  };

  if (state === "loading") {
    return <p className="mgz-league-actions__hint">در حال بررسی وضعیت شما…</p>;
  }

  if (state === "guest") {
    return (
      <div className="mgz-league-actions">
        <p className="mgz-league-actions__hint">برای شرکت در لیگ و ثبت اثر باید وارد شوی.</p>
        <Link
          href={`/auth?next=${encodeURIComponent(`/magazine/leagues/${slug}`)}`}
          className="btn btn--lg"
        >
          ورود و شرکت در لیگ
        </Link>
      </div>
    );
  }

  const joined = mine?.isMember ?? false;

  return (
    <div className="mgz-league-actions">
      {!joined ? (
        <div className="mgz-league-actions__join">
          <p className="mgz-league-actions__hint">
            برای شرکت در این لیگ، مأموریت‌ها را انجام بده و اثرت را بفرست.
          </p>
          <button type="button" className="btn btn--lg" onClick={join} disabled={busy}>
            {busy ? "در حال ثبت…" : "به این لیگ بپیوند"}
          </button>
        </div>
      ) : (
        <div className="mgz-league-actions__member">
          <div className="mgz-league-actions__progress">
            <span className="mgz-chip mgz-chip--strong">پیشرفت تو</span>
            <span className="mgz-chip mgz-chip--plain">{mine?.myTotalPoints ?? 0} امتیاز</span>
            {mine?.myRank != null ? (
              <span className="mgz-chip mgz-chip--plain">رتبهٔ {mine.myRank}</span>
            ) : null}
            {mine?.myBadges.map((b) => (
              <span key={b.badgeKey} className="mgz-chip">
                {b.title}
              </span>
            ))}
          </div>

          <form
            className="mgz-league-actions__form"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <label className="field">
              <span>مأموریت</span>
              <select
                value={form.missionId}
                onChange={(e) => setForm((f) => ({ ...f, missionId: e.target.value }))}
              >
                {missions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} — {m.points} امتیاز
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>عنوان اثر</span>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="مثلاً: کافهٔ تازهٔ محله"
              />
            </label>
            <label className="field">
              <span>روایت عمومی (اختیاری)</span>
              <textarea
                value={form.payload}
                onChange={(e) => setForm((f) => ({ ...f, payload: e.target.value }))}
                rows={3}
                placeholder="نسخه‌ای که با تأیید داور عمومی می‌شود"
              />
            </label>
            <button type="submit" className="btn btn--lg" disabled={busy}>
              {busy ? "در حال ارسال…" : "ثبت اثر"}
            </button>
          </form>

          {message ? <p className="mgz-league-actions__msg">{message}</p> : null}

          {mine?.mySubmissions.length ? (
            <ul className="mgz-league-actions__list">
              {mine.mySubmissions.map((s) => (
                <li key={s.id} className="mgz-league-actions__item">
                  <span className="mgz-league-actions__item-title">{s.title}</span>
                  <span className={`mgz-league-actions__status mgz-league-actions__status--${s.status}`}>
                    {STATUS_FA[s.status] ?? s.status}
                  </span>
                  {s.rejectionReason ? (
                    <span className="mgz-league-actions__reason">دلیل رد: {s.rejectionReason}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
