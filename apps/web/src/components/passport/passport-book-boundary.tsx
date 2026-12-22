"use client";

import { Component, type ReactNode } from "react";

/**
 * PS08 — «حتی در خرابی جلوه گرافیکی به سوابق دسترسی داشته باشم».
 *
 * Error boundary around the animated passport booklet. If the booklet throws
 * during render (a broken graphic layer, a missing asset, a runtime error),
 * the page does NOT crash: the boundary catches it and renders the plain list
 * view instead, so the member keeps access to the same records.
 */
interface Props {
  children: ReactNode;
  fallback: ReactNode;
}

interface State {
  hasError: boolean;
}

export class PassportBookBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: unknown) {
    // Diagnostics only — no external reporting dependency.
    console.error("PassportBook render failed; falling back to list view", error);
  }

  override render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}
