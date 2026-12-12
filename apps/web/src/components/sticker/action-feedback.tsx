"use client";

/**
 * ActionFeedback — a one-shot, non-blocking visual acknowledgment (J1: «ثبت
 * موفق پلن → بازخورد تصویری کوتاه», «غافلگیرم کن → استیکر هدیه»).
 *
 * It shows a sticker + a short label, announces itself politely, and calls
 * `onDone` exactly once after `duration`. The entrance/exit motion is a pure
 * CSS animation that collapses under `prefers-reduced-motion`; the timer is
 * unrelated to motion and still fires so the feedback never lingers.
 */
import { useEffect, useRef } from "react";

export interface ActionFeedbackProps {
  src: string;
  alt: string;
  label: string;
  /** ms before auto-dismiss. */
  duration?: number;
  onDone?: () => void;
}

export function ActionFeedback({
  src,
  alt,
  label,
  duration = 1400,
  onDone,
}: ActionFeedbackProps) {
  const fired = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!fired.current) {
        fired.current = true;
        onDone?.();
      }
    }, duration);
    return () => clearTimeout(t);
  }, [duration, onDone]);

  return (
    <div className="action-feedback" role="status" aria-live="polite">
      <img src={src} alt={alt} width={64} height={64} className="action-feedback__img" draggable={false} />
      <span className="action-feedback__label">{label}</span>
    </div>
  );
}
