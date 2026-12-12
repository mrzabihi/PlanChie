"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Door scanner — host / curator / admin only (the API re-checks the role).
 *
 * Two input paths, both posting the same opaque credential to `/api/check-in`:
 *   • Camera — uses the native `BarcodeDetector` when the browser has it.
 *   • Manual — paste/type the credential (always available; also the fallback
 *     when the camera or detector is unavailable).
 *
 * The verdict is server-authoritative: the client never decides admission, it
 * only displays the server's answer. A scan is de-duplicated server-side, so a
 * double tap cannot admit twice.
 */

type Verdict = {
  ok: boolean;
  kind: string;
  message_fa: string;
  checkedInAt?: number;
};

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
interface BarcodeDetectorCtor {
  new (opts?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

const timeFmt = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });

export function Scanner() {
  const [credential, setCredential] = useState("");
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [history, setHistory] = useState<Verdict[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ value: string; at: number } | null>(null);

  const submit = useCallback(async (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    setVerdict(null);
    try {
      const res = await fetch("/api/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: value }),
      });
      const data = (await res.json()) as Verdict;
      setVerdict(data);
      setHistory((h) => [data, ...h].slice(0, 8));
      if (data.ok) setCredential("");
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Ctor) {
      setCameraError("مرورگر تو اسکن دوربینی را پشتیبانی نمی‌کند؛ کد را دستی وارد کن.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const detector = new Ctor({ formats: ["qr_code"] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const raw = codes[0]?.rawValue;
          if (raw) {
            const now = Date.now();
            const last = lastScanRef.current;
            // Ignore the same code re-detected within 3s (camera frame spam).
            if (!last || last.value !== raw || now - last.at > 3000) {
              lastScanRef.current = { value: raw, at: now };
              void submit(raw);
            }
          }
        } catch {
          /* a single failed frame is not fatal */
        }
        rafRef.current = requestAnimationFrame(() => void tick());
      };
      void tick();
    } catch {
      setCameraError("دسترسی به دوربین ممکن نشد. کد را دستی وارد کن.");
      stopCamera();
    }
  }, [submit, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  return (
    <div className="scan">
      <div className="scan__camera">
        <video
          ref={videoRef}
          className="scan__video"
          playsInline
          muted
          hidden={!cameraOn}
          aria-label="دوربین اسکن بلیت"
        />
        {!cameraOn && (
          <div className="scan__camera-idle">
            <p>دوربین خاموش است.</p>
            <button type="button" className="btn" onClick={() => void startCamera()}>
              روشن کردن دوربین
            </button>
          </div>
        )}
        {cameraOn && (
          <button type="button" className="btn btn--ghost btn--sm scan__stop" onClick={stopCamera}>
            خاموش کردن دوربین
          </button>
        )}
        {cameraError && (
          <p className="scan__camera-error" role="alert">
            {cameraError}
          </p>
        )}
      </div>

      <form
        className="scan__manual"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(credential);
        }}
      >
        <label htmlFor="scan-credential">یا کد بلیت را وارد کن</label>
        <div className="scan__manual-row">
          <input
            id="scan-credential"
            type="text"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder="PC1.…"
            value={credential}
            onChange={(e) => setCredential(e.target.value)}
          />
          <button type="submit" className="btn" disabled={busy || !credential.trim()}>
            {busy ? "بررسی…" : "بررسی"}
          </button>
        </div>
      </form>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      {verdict && (
        <div className="scan__verdict" data-ok={verdict.ok} role="status" aria-live="polite">
          <span className="scan__verdict-mark" aria-hidden="true">
            {verdict.ok ? "✓" : "✕"}
          </span>
          <div>
            <p className="scan__verdict-msg">{verdict.message_fa}</p>
            {verdict.checkedInAt && (
              <p className="scan__verdict-time subtle fa-num">
                {timeFmt.format(new Date(verdict.checkedInAt))}
              </p>
            )}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <section className="scan__history" aria-label="آخرین اسکن‌ها">
          <h2 className="scan__history-title">آخرین اسکن‌ها</h2>
          <ul>
            {history.map((h, i) => (
              <li key={i} data-ok={h.ok}>
                <span aria-hidden="true">{h.ok ? "✓" : "✕"}</span>
                <span>{h.message_fa}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
