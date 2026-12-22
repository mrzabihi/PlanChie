"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type {
  ChannelSummary,
  FriendRequestView,
  FriendView,
  PersonView,
  RelationsOverview,
  SavedPlanView,
} from "@planchie/core";
import { IconFriends, IconUsers, IconHeart, IconPlus } from "@/components/ui/icons";
import { RELATIONS_TAB_KEY, resolveRelationsTab, useScrollRestore } from "./scroll-restore";

type TabKey = "friends" | "requests" | "groups" | "saved" | "suggestions";

const TABS: { key: TabKey; label: string }[] = [
  { key: "friends", label: "دوستان" },
  { key: "requests", label: "درخواست‌ها" },
  { key: "groups", label: "گروه‌های من" },
  { key: "saved", label: "ذخیره‌شده‌ها" },
  { key: "suggestions", label: "پیشنهادها" },
];

function fa(n: number): string {
  return n.toLocaleString("fa-IR");
}

function personName(p: PersonView): string {
  return p.displayName || (p.handle ? `@${p.handle}` : "کاربر");
}

function Avatar({ person }: { person: PersonView }) {
  if (person.avatarUrl) {
    return <img src={person.avatarUrl} alt="" className="rel-row__avatar" width={40} height={40} />;
  }
  return (
    <span className="rel-row__avatar rel-row__avatar--initial" aria-hidden="true">
      {personName(person).slice(0, 1)}
    </span>
  );
}

export function RelationsClient({
  initial,
  groupArt = {},
}: {
  initial: RelationsOverview;
  /** RG02 — server-resolved emblem sticker URL per owned group id. */
  groupArt?: Record<string, string | null>;
}) {
  const [overview, setOverview] = useState(initial);
  const [tab, setTab] = useState<TabKey>("friends");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // PR11: remember the active tab across navigation so returning from a plan
  // detail lands on the same list (and its scroll offset) instead of resetting
  // to «دوستان».
  useEffect(() => {
    try {
      setTab(resolveRelationsTab(window.sessionStorage.getItem(RELATIONS_TAB_KEY)));
    } catch {
      /* storage unavailable — default tab is fine */
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(RELATIONS_TAB_KEY, tab);
    } catch {
      /* ignore */
    }
  }, [tab]);

  // PR11: preserve the scroll offset per role-separated list.
  useScrollRestore(tab);

  const counts = useMemo(
    () => ({
      friends: overview.friends.length,
      requests: overview.incomingRequests.length + overview.outgoingRequests.length,
      groups: overview.ownedGroups.length,
      saved: overview.savedItems.length,
      suggestions: overview.suggestions.length,
    }),
    [overview],
  );

  async function call(
    path: string,
    method: "POST" | "DELETE",
    body: Record<string, unknown>,
    onSuccess: () => void,
  ) {
    setError(null);
    setBusyId(String(body.userId ?? body.planId ?? ""));
    try {
      const res = await fetch(path, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message_fa ?? "خطای غیرمنتظره");
      startTransition(onSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusyId(null);
    }
  }

  function accept(req: FriendRequestView) {
    call("/api/profile/friends/respond", "POST", { userId: req.userId, action: "accept" }, () => {
      setOverview((o) => ({
        ...o,
        incomingRequests: o.incomingRequests.filter((r) => r.userId !== req.userId),
        friends: [{ ...req, since: new Date().toISOString() }, ...o.friends],
      }));
    });
  }

  function decline(req: FriendRequestView) {
    call("/api/profile/friends/respond", "POST", { userId: req.userId, action: "decline" }, () => {
      setOverview((o) => ({
        ...o,
        incomingRequests: o.incomingRequests.filter((r) => r.userId !== req.userId),
      }));
    });
  }

  function removeFriend(friend: FriendView) {
    call("/api/profile/friends", "DELETE", { userId: friend.userId }, () => {
      setOverview((o) => ({
        ...o,
        friends: o.friends.filter((f) => f.userId !== friend.userId),
      }));
    });
  }

  function cancelOutgoing(req: FriendRequestView) {
    call("/api/profile/friends", "DELETE", { userId: req.userId }, () => {
      setOverview((o) => ({
        ...o,
        outgoingRequests: o.outgoingRequests.filter((r) => r.userId !== req.userId),
      }));
    });
  }

  function sendRequest(person: PersonView) {
    call("/api/profile/friends", "POST", { userId: person.userId }, () => {
      setOverview((o) => ({
        ...o,
        suggestions: o.suggestions.filter((s) => s.userId !== person.userId),
        outgoingRequests: [
          { ...person, requestedAt: new Date().toISOString() },
          ...o.outgoingRequests,
        ],
      }));
    });
  }

  function unsave(item: SavedPlanView) {
    call("/api/profile/saved", "DELETE", { planId: item.planId }, () => {
      setOverview((o) => ({
        ...o,
        savedItems: o.savedItems.filter((s) => s.planId !== item.planId),
      }));
    });
  }

  return (
    <div className="rel">
      <div className="rel__tabs" role="tablist" aria-label="بخش‌های روابط من">
        {TABS.map((t) => {
          const selected = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`rel__tab${selected ? " is-active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              <span className="rel__tab-count">{fa(counts[t.key])}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}

      {tab === "friends" ? (
        <section className="rel__panel" aria-label="دوستان">
          {overview.friends.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <IconFriends />
              </span>
              <h2 className="empty-state__title">هنوز دوستی نداری</h2>
              <p className="empty-state__text">
                از پیشنهادها یک نفر را انتخاب کن یا از صفحهٔ پروفایل درخواست دوستی بفرست
              </p>
              <button type="button" className="btn" onClick={() => setTab("suggestions")}>
                دیدن پیشنهادها
              </button>
            </div>
          ) : (
            <ul className="rel__list">
              {overview.friends.map((f) => (
                <li key={f.userId} className="rel-row">
                  <Avatar person={f} />
                  <span className="rel-row__body">
                    <span className="rel-row__name">{personName(f)}</span>
                    {f.handle ? <span className="rel-row__meta">@{f.handle}</span> : null}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={busyId === f.userId}
                    onClick={() => removeFriend(f)}
                  >
                    حذف دوست
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "requests" ? (
        <section className="rel__panel" aria-label="درخواست‌های دوستی">
          <h2 className="rel__subhead">درخواست‌های رسیده</h2>
          {overview.incomingRequests.length === 0 ? (
            <p className="subtle rel__empty">درخواست تازه‌ای نداری</p>
          ) : (
            <ul className="rel__list">
              {overview.incomingRequests.map((r) => (
                <li key={r.userId} className="rel-row">
                  <Avatar person={r} />
                  <span className="rel-row__body">
                    <span className="rel-row__name">{personName(r)}</span>
                    {r.handle ? <span className="rel-row__meta">@{r.handle}</span> : null}
                  </span>
                  <span className="rel-row__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      disabled={busyId === r.userId}
                      onClick={() => accept(r)}
                    >
                      پذیرفتن
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      disabled={busyId === r.userId}
                      onClick={() => decline(r)}
                    >
                      رد کردن
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="rel__subhead">درخواست‌های فرستاده</h2>
          {overview.outgoingRequests.length === 0 ? (
            <p className="subtle rel__empty">درخواستی نفرستاده‌ای</p>
          ) : (
            <ul className="rel__list">
              {overview.outgoingRequests.map((r) => (
                <li key={r.userId} className="rel-row">
                  <Avatar person={r} />
                  <span className="rel-row__body">
                    <span className="rel-row__name">{personName(r)}</span>
                    {r.handle ? <span className="rel-row__meta">@{r.handle}</span> : null}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={busyId === r.userId}
                    onClick={() => cancelOutgoing(r)}
                  >
                    لغو درخواست
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "groups" ? (
        <section className="rel__panel" aria-label="گروه‌های تحت مدیریت">
          {overview.ownedGroups.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <IconUsers />
              </span>
              <h2 className="empty-state__title">هنوز گروهی نساخته‌ای</h2>
              <p className="empty-state__text">
                یک گروه بساز، نشان انتخاب کن و دوستانت را جمع کن
              </p>
              <Link href="/groups/new" className="btn">
                <IconPlus size={18} />
                <span>ساخت گروه</span>
              </Link>
            </div>
          ) : (
            <ul className="rel__list">
              {overview.ownedGroups.map((g: ChannelSummary) => (
                <li key={g.id} className="rel-row">
                  {groupArt[g.id] ? (
                    <img
                      src={groupArt[g.id] ?? undefined}
                      alt=""
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      className="rel-row__avatar sticker-thumb"
                      style={{ width: 40, height: 40 }}
                    />
                  ) : (
                    <span className="rel-row__avatar rel-row__avatar--initial" aria-hidden="true">
                      {g.name.slice(0, 1)}
                    </span>
                  )}
                  <span className="rel-row__body">
                    <span className="rel-row__name">{g.name}</span>
                    <span className="rel-row__meta">@{g.handle}</span>
                  </span>
                  <span className="rel-row__badge">مدیر</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "saved" ? (
        <section className="rel__panel" aria-label="پلن‌های ذخیره‌شده">
          {overview.savedItems.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <IconHeart />
              </span>
              <h2 className="empty-state__title">هنوز پلنی ذخیره نکرده‌ای</h2>
              <p className="empty-state__text">
                از صفحهٔ هر پلن، دکمهٔ ذخیره را بزن تا اینجا ببینی
              </p>
              <Link href="/discover" className="btn">
                کشف تجربه‌ها
              </Link>
            </div>
          ) : (
            <ul className="rel__list">
              {overview.savedItems.map((s) => (
                <li key={s.planId} className="rel-row">
                  <span className="rel-row__avatar rel-row__avatar--initial" aria-hidden="true">
                    {s.title.slice(0, 1)}
                  </span>
                  <Link href={`/plans/${s.planId}`} className="rel-row__body rel-row__link">
                    <span className="rel-row__name">{s.title}</span>
                    <span className="rel-row__meta">مشاهدهٔ پلن</span>
                  </Link>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={busyId === s.planId}
                    onClick={() => unsave(s)}
                  >
                    حذف از ذخیره‌ها
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "suggestions" ? (
        <section className="rel__panel" aria-label="پیشنهادهای دوستی">
          {overview.suggestions.length === 0 ? (
            <p className="subtle rel__empty">پیشنهاد تازه‌ای نیست</p>
          ) : (
            <ul className="rel__list">
              {overview.suggestions.map((p) => (
                <li key={p.userId} className="rel-row">
                  <Avatar person={p} />
                  <span className="rel-row__body">
                    <span className="rel-row__name">{personName(p)}</span>
                    {p.handle ? <span className="rel-row__meta">@{p.handle}</span> : null}
                  </span>
                  <button
                    type="button"
                    className="btn btn--soft btn--sm"
                    disabled={busyId === p.userId}
                    onClick={() => sendRequest(p)}
                  >
                    درخواست دوستی
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
