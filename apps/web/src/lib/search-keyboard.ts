/**
 * SR07 — keyboard + screen-reader rules for the search combobox (pure, tested).
 *
 * The search card is an ARIA combobox with a listbox popup. These helpers own
 * the deterministic parts so the component stays a thin renderer:
 *  - arrow / Home / End navigation over the visible options,
 *  - Enter selects the active option (never submits the form),
 *  - Escape closes and returns focus to the input,
 *  - Tab closes the popup and lets focus move on (never selects),
 *  - the live-region text that announces the active option and the count,
 *  - the selection effect: a plain GET navigation, never a signup/membership
 *    mutation (non-negotiable #4 — browsing needs no account).
 */

export type NavKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

const NAV_KEYS: readonly string[] = ["ArrowDown", "ArrowUp", "Home", "End"];

export function isNavKey(key: string): key is NavKey {
  return NAV_KEYS.includes(key);
}

/**
 * Next active option index for a navigation key. `-1` means "nothing active".
 * ArrowDown from nothing lands on the first option; ArrowUp from nothing lands
 * on the last; both wrap around.
 */
export function nextActiveIndex(current: number, count: number, key: NavKey): number {
  if (count <= 0) return -1;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowDown") {
    if (current < 0) return 0;
    return (current + 1) % count;
  }
  // ArrowUp
  if (current < 0) return count - 1;
  return (current - 1 + count) % count;
}

/** The `aria-activedescendant` id for the active option, or undefined. */
export function activeOptionId(activeIndex: number): string | undefined {
  return activeIndex >= 0 ? `suggestion-${activeIndex}` : undefined;
}

export type EnterIntent = "select" | "submit" | "none";

/**
 * What Enter means right now: with the popup open and an option active it
 * selects that option (and must NOT submit the form); otherwise it submits
 * the query.
 */
export function enterIntent(open: boolean, activeIndex: number): EnterIntent {
  if (open && activeIndex >= 0) return "select";
  return "submit";
}

/** Tab always closes the popup and never selects an option. */
export function tabClosesPopup(key: string): boolean {
  return key === "Tab";
}

/** Escape closes the popup and returns focus to the input. */
export function escapeClosesPopup(key: string): boolean {
  return key === "Escape";
}

function faNumber(n: number): string {
  return new Intl.NumberFormat("fa-IR").format(n);
}

/** Live-region text for the active option: «گزینه ۲ از ۵: عنوان». */
export function describeActiveOption(
  items: ReadonlyArray<{ title: string }>,
  activeIndex: number,
): string | null {
  if (activeIndex < 0 || activeIndex >= items.length) return null;
  const item = items[activeIndex];
  if (!item) return null;
  return `گزینه ${faNumber(activeIndex + 1)} از ${faNumber(items.length)}: ${item.title}`;
}

/** Live-region text for the result count. */
export function describeResultCount(count: number): string {
  if (count <= 0) return "نتیجه‌ای پیدا نشد";
  return `${faNumber(count)} نتیجه پیدا شد`;
}

/**
 * What selecting a suggestion does: open its href in a new tab with a plain
 * GET. It never POSTs, never creates an account, and never joins a plan or
 * group — selection is navigation, not intent to sign up.
 */
export function selectionEffect(item: { href: string }): {
  href: string;
  method: "GET";
  newTab: true;
  mutates: false;
} {
  return { href: item.href, method: "GET", newTab: true, mutates: false };
}
