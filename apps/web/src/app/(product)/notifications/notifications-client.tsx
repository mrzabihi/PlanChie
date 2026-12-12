"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { NotificationView } from "@planchie/core";
import { IconBell } from "@/components/ui/icons";

const KIND_LABEL: Record<string, string> = {
  plan_invite: "دعوت",
  plan_reminder: "یادآوری",
  plan_started: "شروع قرار",
  plan_ended: "پایان قرار",
  plan_cancelled: "لغو",
  membership_approved: "تأیید حضور",
  membership_rejected: "رد درخواست",
  ticket_issued: "بلیت",
  group_broadcast: "گروه",
  review_result: "بازبینی",
  system: "سیستم",
};

const dateFmt = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

export function NotificationsClient({
  initial,
  initialUnread,
}: {
  initial: NotificationView[];
  initialUnread: number;
}) {
  const [items, setItems] = useState(initial);
  const [unread, setUnread] = useState(initialUnread);
  const [pending, startTransition] = useTransition();

  function markOne(id: string) {
    const target = items.find((n) => n.id === id);
    if (!target || target.read) return;
    // Optimistic: flip locally, then persist. A failure reverts.
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    startTransition(async () => {
      const res = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
      if (!res.ok) {
        setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: false } : n)));
        setUnread((u) => u + 1);
      }
    });
  }

  function markAll() {
    if (unread === 0) return;
    const snapshot = items;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    startTransition(async () => {
      const res = await fetch("/api/notifications", { method: "PATCH" });
      if (!res.ok) {
        setItems(snapshot);
        setUnread(snapshot.filter((n) => !n.read).length);
      }
    });
  }

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state__icon" aria-hidden="true">
          <IconBell />
        </span>
        <h2 className="empty-state__title">هنوز اعلانی نداری</h2>
        <p className="empty-state__text">
          وقتی قرارها نزدیک شوند یا خبری برایت باشد، همین‌جا می‌بینی
        </p>
        <Link href="/discover" className="btn">
          کشف تجربه‌ها
        </Link>
      </div>
    );
  }

  return (
    <div className="notif">
      <div className="notif__bar">
        <span className="notif__count" aria-live="polite">
          {unread > 0 ? `${unread} اعلان خوانده‌نشده` : "همه خوانده شده"}
        </span>
        <button
          type="button"
          className="btn btn--sm btn--ghost"
          onClick={markAll}
          disabled={unread === 0 || pending}
        >
          خواندن همه
        </button>
      </div>

      <ul className="notif__list" aria-label="اعلان‌ها">
        {items.map((n) => {
          const body = (
            <>
              <span className="notif__kind">{KIND_LABEL[n.kind] ?? "اعلان"}</span>
              <span className="notif__title">{n.title}</span>
              <span className="notif__text">{n.body}</span>
              <time className="notif__time" dateTime={n.createdAt}>
                {dateFmt.format(new Date(n.createdAt))}
              </time>
            </>
          );
          return (
            <li key={n.id} className={`notif__item${n.read ? "" : " is-unread"}`}>
              {n.href ? (
                <Link
                  href={n.href}
                  className="notif__link"
                  onClick={() => markOne(n.id)}
                >
                  {body}
                </Link>
              ) : (
                <button
                  type="button"
                  className="notif__link notif__link--plain"
                  onClick={() => markOne(n.id)}
                >
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
