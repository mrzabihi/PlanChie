"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Glass, SegmentedControl } from "glisse";
import { IconPlus, IconSearch } from "@/components/ui/icons";

export interface ManagePlan {
  id: string;
  title: string;
  status: string;
  visibility: string;
  priceModel: string;
  capacity: number | null;
  seatsTaken: number;
  startsAt: string | null;
  publishedAt: string | null;
  /** Server-resolved sticker URL (null → monogram fallback). */
  stickerSrc: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در بازبینی",
  published: "منتشرشده",
  full: "تکمیل ظرفیت",
  in_progress: "در حال برگزاری",
  completed: "برگزارشده",
  cancelled: "لغوشده",
};

const STATUS_TONE: Record<string, string> = {
  draft: "info",
  pending_review: "warn",
  published: "safe",
  full: "warn",
  in_progress: "safe",
  completed: "neutral",
  cancelled: "danger",
};

type Tab = "all" | "draft" | "pending_review" | "published" | "cancelled";

const TABS: { value: Tab; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "draft", label: "پیش‌نویس" },
  { value: "pending_review", label: "در بازبینی" },
  { value: "published", label: "منتشرشده" },
  { value: "cancelled", label: "لغوشده" },
];

function faDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      calendar: "persian",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export function ManageClient({ plans }: { plans: ManagePlan[] }) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plans.filter((p) => {
      if (tab !== "all" && p.status !== tab) return false;
      if (q && !p.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [plans, tab, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: plans.length };
    for (const p of plans) c[p.status] = (c[p.status] ?? 0) + 1;
    return c;
  }, [plans]);

  return (
    <>
      <div className="manage-toolbar">
        <SegmentedControl
          items={TABS.map((t) => ({
            value: t.value,
            label: `${t.label}${counts[t.value] ? ` (${counts[t.value]})` : ""}`,
          }))}
          value={tab}
          onValueChange={(v) => setTab(v as Tab)}
          size="md"
          aria-label="فیلتر وضعیت"
        />

        <label className="manage-search">
          <IconSearch size={18} className="manage-search__icon" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی عنوان…"
            aria-label="جست‌وجوی پلن‌ها"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state__title">
            {plans.length === 0 ? "هنوز پلنی نساخته‌ای" : "پلنی با این فیلتر پیدا نشد"}
          </h2>
          <p className="empty-state__text">
            {plans.length === 0
              ? "از یک ایده‌ی ساده شروع کن؛ ساخت پیش‌نویس کمتر از یک دقیقه طول می‌کشد."
              : "فیلتر یا جست‌وجو را تغییر بده."}
          </p>
          {plans.length === 0 && (
            <Link href="/plans/new" className="btn">
              <IconPlus size={18} />
              <span>ساخت اولین پلن</span>
            </Link>
          )}
        </div>
      ) : (
        <ul className="manage-cards">
          {filtered.map((p) => (
            <li key={p.id}>
              <Glass className="manage-card">
                <Link href={`/plans/${p.id}`} className="manage-card__link">
                  <span className="manage-card__cover" aria-hidden="true">
                    {p.stickerSrc ? (
                      <img
                        src={p.stickerSrc}
                        alt=""
                        width={64}
                        height={64}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="sticker-thumb"
                        style={{ width: 64, height: 64 }}
                      />
                    ) : (
                      <span
                        className="sticker-thumb sticker-thumb--monogram"
                        style={{ width: 64, height: 64, fontSize: 26 }}
                      >
                        {p.title.trim().slice(0, 1) || "؟"}
                      </span>
                    )}
                  </span>
                  <span className="manage-card__body">
                    <span className="manage-card__title">{p.title}</span>
                    <span className="manage-card__meta">
                      {p.visibility === "public"
                        ? "عمومی"
                        : p.visibility === "confidential"
                          ? "محرمانه"
                          : "خصوصی"}{" "}
                      ·{" "}
                      {p.priceModel === "free" ? "رایگان" : "پولی"}
                      {p.capacity ? ` · ظرفیت ${p.capacity} نفر` : ""}
                    </span>
                    <span className="manage-card__date">
                      {p.startsAt ? `شروع: ${faDate(p.startsAt)}` : "بدون زمان‌بندی"}
                    </span>
                  </span>
                  <span
                    className={`badge badge--${STATUS_TONE[p.status] ?? "info"}`}
                  >
                    {STATUS_LABEL[p.status] ?? p.status}
                  </span>
                </Link>
              </Glass>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
