"use client";

import type { ReactNode } from "react";
import styles from "./visual.module.css";

export type ButtonState = "idle" | "loading" | "success" | "error";

/**
 * StatefulButton — a submit button that reflects its async state (Aceternity
 * "Stateful Button" pattern). The label and a spinner communicate progress;
 * `aria-busy` and `disabled` keep it accessible. No animation under reduced
 * motion (the spinner stops, the label still changes).
 */
export function StatefulButton({
  children,
  state = "idle",
  className = "",
  type = "submit",
  disabled,
  onClick,
  loadingLabel = "در حال ارسال…",
}: {
  children: ReactNode;
  state?: ButtonState;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  loadingLabel?: string;
}) {
  const busy = state === "loading";
  return (
    <button
      type={type}
      className={`${styles.stateful} ${className}`.trim()}
      data-state={state}
      aria-busy={busy}
      disabled={disabled || busy}
      onClick={onClick}
    >
      {busy && <span className={styles.spinner} aria-hidden="true" />}
      {busy ? loadingLabel : children}
    </button>
  );
}
