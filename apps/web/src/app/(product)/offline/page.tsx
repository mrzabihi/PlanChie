import Link from "next/link";
import { IconArrowLeft } from "@/components/ui/icons";

export const metadata = { title: "آفلاین" };

export default function OfflinePage() {
  return (
    <div className="container container--narrow">
      <div className="empty-state">
        <span className="empty-state__icon" aria-hidden="true">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M2 8.5a15 15 0 0 1 20 0" />
            <path d="M5 12a10 10 0 0 1 14 0" />
            <path d="M8.5 15.5a5 5 0 0 1 7 0" />
            <path d="M12 19h.01" />
            <path d="m3 3 18 18" />
          </svg>
        </span>
        <h1 className="empty-state__title">اتصال ضعیفه…</h1>
        <p className="empty-state__text">
          به نظر می‌رسد آفلاین هستی. وقتی اتصال برگشت، دوباره تلاش کن. بلیت‌هایت همیشه در دسترس‌اند.
        </p>
        <Link href="/home" className="btn btn--soft">
          <IconArrowLeft size={18} />
          <span>تلاش دوباره</span>
        </Link>
      </div>
    </div>
  );
}
