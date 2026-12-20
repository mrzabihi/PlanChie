/**
 * PR02 — the optional completion step can be skipped.
 *
 * The skip is a non-sensitive UI preference stored per browser in
 * localStorage (never any profile data, never sent to the server). This pure
 * helper keeps the storage contract testable and tolerates unavailable
 * storage (private mode / blocked cookies) by simply not skipping.
 */

export const COMPLETION_SKIP_KEY = "planchie-completion-skipped";

export interface SkipStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isCompletionSkipped(storage: SkipStorage | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(COMPLETION_SKIP_KEY) === "1";
  } catch {
    return false;
  }
}

export function markCompletionSkipped(storage: SkipStorage | null | undefined): void {
  if (!storage) return;
  try {
    storage.setItem(COMPLETION_SKIP_KEY, "1");
  } catch {
    // Storage unavailable — the in-memory state still hides the bar for this view.
  }
}
