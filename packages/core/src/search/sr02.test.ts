import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  MIN_MATCH_SCORE,
  matchesSearch,
  scoreFields,
  searchScore,
  searchTokens,
  suggestQuery,
  trigramSimilarity,
} from "./match";
import { normalizeForSearch, normalizeForTokens, normalizeQuery } from "./normalize-search";
import { collectDiscoveryPlans } from "../discovery/source";
import { planSearchScore } from "../discovery/readmodel";

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const prevDev = process.env.AUTH_DEV_MODE;

beforeAll(() => {
  process.env.AUTH_DEV_MODE = "1";
});
afterAll(() => {
  if (prevDev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prevDev;
});

/** The approved SR02 sample: the demo book-club plan. */
const BOOK_TITLE = "دورهمی کتاب: خواندن «ملت عشق» با هم";

/** Read the real demo summary at runtime (never hardcode copy in a test). */
function bookSummary(): string {
  const all = collectDiscoveryPlans({}, NOW);
  const book = all.items.find((p) => p.title === BOOK_TITLE);
  return book?.summary ?? "";
}

describe("SR02 — Persian search normalization is one pipeline", () => {
  it("normalizeForTokens turns ZWNJ into a space, normalizeForSearch removes it", () => {
    expect(normalizeForSearch("کتاب\u200cخوانی")).toBe("کتابخوانی");
    expect(normalizeForTokens("کتاب\u200cخوانی")).toBe("کتاب خوانی");
    expect(searchTokens("کتاب\u200cخوانی")).toEqual(["کتاب", "خوانی"]);
  });

  it("Arabic glyphs, diacritics and Persian digits fold to one form", () => {
    expect(normalizeQuery("كتاب خواني")).toBe("کتاب خوانی");
    expect(normalizeQuery("کتاب‌خوانی")).toBe("کتابخوانی");
    expect(normalizeQuery("کتابخوانی")).toBe("کتابخوانی");
    expect(normalizeQuery("سینما ۱۴۰۵")).toBe("سینما 1405");
  });
});

describe("SR02 — the four spelling variants reach the same target", () => {
  const variants = ["کتابخوانی", "كتاب خواني", "کتاب‌خوانی", "کتاب خوانی"];

  it("every correct variant matches the demo book club", () => {
    for (const q of variants) {
      const out = collectDiscoveryPlans({ q }, NOW);
      expect(
        out.items.some((p) => p.title === BOOK_TITLE),
        `"${q}" must find the book club`,
      ).toBe(true);
    }
  });

  it("the near-typo «کتابخانی» still finds the book club", () => {
    const out = collectDiscoveryPlans({ q: "کتابخانی" }, NOW);
    expect(out.items.some((p) => p.title === BOOK_TITLE)).toBe(true);
  });

  it("all variants score above the match floor against the real fields", () => {
    const fields = [BOOK_TITLE, bookSummary()];
    for (const q of [...variants, "کتابخانی"]) {
      expect(scoreFields(fields, q), `"${q}"`).toBeGreaterThan(0);
    }
  });

  it("an unrelated query does not match the book club", () => {
    const fields = [BOOK_TITLE, bookSummary()];
    expect(scoreFields(fields, "کوهنوردی")).toBe(0);
    expect(scoreFields(fields, "شنا")).toBe(0);
  });
});

describe("SR02 — exact match ranks above fuzzy", () => {
  it("searchScore orders exact > prefix > substring > token > trigram", () => {
    expect(searchScore("کتابخوانی", "کتابخوانی")).toBe(100);
    expect(searchScore("کتاب", "کتابخوانی")).toBe(80);
    expect(searchScore("خوانی", "کتابخوانی")).toBe(60);
    expect(searchScore("کتاب خوانی", "کتاب خوانی")).toBe(100);
    expect(searchScore("کتاب خوانی", "کتاب‌خوانی")).toBe(40);
    expect(searchScore("کتابخانی", "کتابخوانی")).toBe(40); // token fuzzy (1 edit)
    expect(searchScore("کتابخان", "کتابخوانی")).toBe(20); // trigram-only fallback
    expect(searchScore("کوهنوردی", "کتابخوانی")).toBe(0);
  });

  it("a stronger text match sorts ahead of a weaker one", () => {
    const exact = { title: "کتابخوانی", summary: null, venue: { venueName: null }, world: null };
    const fuzzy = { title: "کتابخانی", summary: null, venue: { venueName: null }, world: null };
    const mk = (id: string, title: string) => ({
      id,
      title,
      summary: null,
      world: null,
      deliveryMode: "onsite" as const,
      priceModel: "free" as const,
      capacity: null,
      seatsTaken: 0,
      startsAt: null,
      endsAt: null,
      venue: { venueName: null, addressBand: null, city: null, lat: null, lng: null },
      live: false,
      demo: true,
      source: "test",
      checkedAt: new Date(NOW).toISOString(),
      confidence: 0.5,
      artChoice: null,
    });
    const a = mk("exact", exact.title);
    const b = mk("fuzzy", fuzzy.title);
    expect(planSearchScore(a, "کتابخوانی")).toBeGreaterThan(planSearchScore(b, "کتابخوانی"));
  });

  it("trigram similarity still backs the single-token typo fallback", () => {
    expect(trigramSimilarity("کتابخانی", "کتابخوانی")).toBeGreaterThanOrEqual(MIN_MATCH_SCORE);
  });
});

describe("SR02 — near-typo suggestion is allowed, never invented", () => {
  // Evaluated lazily: the demo universe needs AUTH_DEV_MODE set in beforeAll.
  const texts = (): string[] => [BOOK_TITLE, bookSummary()];

  it("suggests the real word for a near typo", () => {
    expect(suggestQuery("کتابخانی", texts())).toBe("کتابخوانی");
  });

  it("stays silent when the query already matches", () => {
    expect(suggestQuery("کتابخوانی", texts())).toBeNull();
  });

  it("stays silent for an unrelated word or a short word", () => {
    expect(suggestQuery("کوهنوردی", texts())).toBeNull();
    expect(suggestQuery("کوه", texts())).toBeNull();
  });

  it("corrects only the typo token in a multi-word query", () => {
    expect(suggestQuery("کتابخانی در پارک", texts())).toBe("کتابخوانی در پارک");
  });
});

describe("SR02 — token matching keeps synonyms and word boundaries", () => {
  it("matches a synonym token", () => {
    expect(matchesSearch("فیلم", "شب سینما در پارک")).toBe(true);
    expect(matchesSearch("سینما", "شب سینما در پارک")).toBe(true);
  });

  it("requires every query token to match", () => {
    expect(matchesSearch("سینما کوه", "شب سینما")).toBe(false);
  });

  it("an empty query matches everything", () => {
    expect(matchesSearch("", "anything")).toBe(true);
  });
});
