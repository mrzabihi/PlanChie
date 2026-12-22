/**
 * SR09 — continuous pagination rules (pure, unit-tested).
 *
 * A page is appended to the group it belongs to; items are de-duplicated by
 * (type, id) so a replayed or overlapping page can never repeat a row. The
 * next cursor always comes from the newest page.
 */

export interface PageItem {
  type: string;
  id: string;
}

export interface PageGroup<T extends PageItem = PageItem> {
  type: string;
  count: number;
  items: T[];
  nextCursor: string | null;
}

/** True when the group has another page to fetch. */
export function canLoadMore(group: PageGroup | null | undefined): boolean {
  return Boolean(group && group.nextCursor);
}

/**
 * Append `page` to `existing`, de-duplicating by (type, id). The count is the
 * server's total for the group; the cursor is the newest page's cursor.
 */
export function appendPage<T extends PageItem>(
  existing: PageGroup<T>,
  page: PageGroup<T>,
): PageGroup<T> {
  const seen = new Set(existing.items.map((i) => `${i.type}:${i.id}`));
  const merged = [...existing.items];
  for (const item of page.items) {
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return {
    type: existing.type,
    count: page.count,
    items: merged,
    nextCursor: page.nextCursor,
  };
}

/** Build the query string for the next page of a group. */
export function nextPageParams(query: string, scope: string, cursor: string): URLSearchParams {
  const params = new URLSearchParams({ q: query.trim(), scope, cursor });
  return params;
}
