"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Honest offline/online banner (Map §11 «حریم خصوصی، PWA و تفکیک محیط»).
 *
 * The network is the priority source of fresh data. When the connection drops
 * we say exactly that — «برای دیدن وضعیت تازه دوباره وصل شو» — and never claim
 * a confirmed live state, guaranteed capacity, reservation or payment. On
 * reconnect we refresh the router so server-rendered pages (discover, home)
 * re-fetch fresh data.
 */
export function NetworkStatus() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (offline) return;
    // Back online → refresh fresh data for the current route.
    router.refresh();
  }, [offline]);

  if (!offline) return null;

  return (
    <div className="net-status" role="status" aria-live="polite">
      <span className="net-status__dot" aria-hidden="true" />
      آفلاین هستی — برای دیدن وضعیت تازه دوباره وصل شو.
    </div>
  );
}
