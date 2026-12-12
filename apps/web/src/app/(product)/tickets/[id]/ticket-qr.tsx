"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * The admission QR — the ONLY real, scannable QR in the product.
 *
 * The credential is fetched from the owner-only API (`GET /api/tickets/[id]`)
 * on mount rather than passed as a server prop, so it never appears in the
 * server-rendered HTML or the RSC payload — only in this browser's memory.
 *
 * The payload is the opaque, HMAC-signed ticket credential (`PC1.<id>.<sig>`).
 * It carries NO name, phone, national id, address, price, or raw permanent
 * token — only an id the server can verify and look up.
 */
export function TicketQr({ ticketId, size = 260 }: { ticketId: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/tickets/${ticketId}`, { cache: "no-store" });
        if (!res.ok) throw new Error("ticket fetch failed");
        const data = (await res.json()) as { ticket?: { credential?: string } };
        const credential = data.ticket?.credential;
        if (!credential) throw new Error("no credential");
        const url = await QRCode.toDataURL(credential, {
          margin: 2,
          width: size * 2,
          errorCorrectionLevel: "M",
          color: { dark: "#1a1a1a", light: "#fffdf8" },
        });
        if (!cancelled) setDataUrl(url);
      } catch {
        if (!cancelled) setError(true);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [ticketId, size]);

  if (error) {
    return (
      <p className="tkt-qr__error" role="alert">
        نمایش کد QR ممکن نشد. صفحه را دوباره باز کن.
      </p>
    );
  }

  return (
    <div className="tkt-qr" style={{ width: size, height: size }}>
      {dataUrl ? (
        // A data URL, not an optimizable asset — next/image cannot serve it.
        <img src={dataUrl} alt="کد QR ورود به تجربه" width={size} height={size} />
      ) : (
        <span className="tkt-qr__skeleton" aria-hidden="true" />
      )}
    </div>
  );
}
