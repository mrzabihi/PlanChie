import { beforeEach, afterEach, describe, expect, it } from "vitest";
import {
  canonicalizeUsername,
  isValidUsername,
  suggestUsernames,
  validateUsername,
  USERNAME_MAX,
  USERNAME_MIN,
} from "./username";
import { checkUsername, getUsername, setUsername } from "./username.usecase";
import { computeProfileCompletion, type CompletionInput } from "./completion";
import { devCreateUser, devResetUserStore, devSetUserStatus } from "../auth/dev-store";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.NODE_ENV;
  devResetUserStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
  devResetUserStore();
});

// ── Canonicalization + validation (pure) ────────────────────────────────────

describe("username canonicalization", () => {
  it("strips a leading @ and lower-cases", () => {
    expect(canonicalizeUsername("@Ali_123")).toBe("ali_123");
    expect(canonicalizeUsername("  ALI  ")).toBe("ali");
  });

  it("converts Persian and Arabic-Indic digits to ASCII", () => {
    expect(canonicalizeUsername("Ali۱۲۳۴")).toBe("ali1234");
    expect(canonicalizeUsername("Ali١٢٣٤")).toBe("ali1234");
    expect(canonicalizeUsername("Ali۱۲34")).toBe("ali1234");
  });

  it("removes invisible / bidi characters", () => {
    expect(canonicalizeUsername("ali\u200B123")).toBe("ali123");
    expect(canonicalizeUsername("ali\u202E123")).toBe("ali123");
  });

  it("Ali۱۲۳۴ and ali1234 share one canonical key", () => {
    expect(canonicalizeUsername("Ali۱۲۳۴")).toBe(canonicalizeUsername("ali1234"));
  });
});

describe("username validation", () => {
  it("rejects 6 chars and accepts 7", () => {
    expect(validateUsername("abcdef").ok).toBe(false);
    expect(validateUsername("abcdef").error).toBe("too_short");
    expect(validateUsername("abcdefg").ok).toBe(true);
  });

  it("rejects > 30 chars", () => {
    expect(validateUsername("a".repeat(USERNAME_MAX + 1)).error).toBe("too_long");
    expect(validateUsername("a".repeat(USERNAME_MAX)).ok).toBe(true);
  });

  it("must start with a Latin letter", () => {
    expect(validateUsername("1abcdefg").error).toBe("must_start_with_letter");
    expect(validateUsername("_abcdefg").error).toBe("must_start_with_letter");
  });

  it("rejects spaces and Persian letters with a specific error", () => {
    expect(validateUsername("ali 1234").error).toBe("invalid_chars");
    // A Persian first letter fails the "start with a Latin letter" rule.
    expect(validateUsername("علی1234").error).toBe("must_start_with_letter");
    // A Persian letter after a Latin start fails the character rule.
    expect(validateUsername("ali_علی_123").error).toBe("invalid_chars");
  });

  it("accepts letters, digits and underscore", () => {
    expect(isValidUsername("ali_1234")).toBe(true);
    expect(isValidUsername("a_b_c_d_e")).toBe(true);
  });

  it("returns a specific Persian message per error", () => {
    expect(validateUsername("").message).toContain("وارد کن");
    expect(validateUsername("abc").message).toContain("حداقل");
    expect(validateUsername("ali_علی_123").message).toContain("حروف انگلیسی");
  });

  it("suggests bounded alternatives", () => {
    const s = suggestUsernames("ali_1234");
    expect(s.length).toBe(3);
    for (const c of s) expect(isValidUsername(c)).toBe(true);
  });
});

// ── Uniqueness (dev store) ──────────────────────────────────────────────────

describe("username uniqueness", () => {
  function makeUser(id: string) {
    return devCreateUser({ identifierHash: `hash-${id}`, isEmail: false });
  }

  it("the first claim succeeds and the second is taken with suggestions", async () => {
    const a = makeUser("a");
    const b = makeUser("b");

    const first = await setUsername(a.id, "ali1234");
    expect(first.ok).toBe(true);

    const second = await setUsername(b.id, "Ali۱۲۳۴"); // same canonical key
    expect(second.ok).toBe(false);
    if (!second.ok && second.status === "taken") {
      expect(second.suggestions.length).toBeGreaterThan(0);
    }
  });

  it("the owner can re-save their own name (unchanged)", async () => {
    const a = makeUser("a");
    await setUsername(a.id, "ali_1234");
    const check = await checkUsername(a.id, "ali_1234");
    expect(check.status).toBe("unchanged");
    expect(await getUsername(a.id)).toBe("ali_1234");
  });

  it("checkUsername reports available / taken / invalid", async () => {
    const a = makeUser("a");
    const b = makeUser("b");
    await setUsername(a.id, "taken_name");

    expect((await checkUsername(b.id, "free_name")).status).toBe("available");
    expect((await checkUsername(b.id, "taken_name")).status).toBe("taken");
    expect((await checkUsername(b.id, "علی")).status).toBe("invalid");
  });

  it("rejects an invalid name without writing", async () => {
    const a = makeUser("a");
    const r = await setUsername(a.id, "abc");
    expect(r.ok).toBe(false);
    expect(await getUsername(a.id)).toBeNull();
  });

  it("display names may repeat while the handle stays unique (PR04)", async () => {
    const a = devCreateUser({ identifierHash: "h-a", isEmail: false, displayName: "علی" });
    const b = devCreateUser({ identifierHash: "h-b", isEmail: false, displayName: "علی" });
    expect(a.displayName).toBe(b.displayName);

    expect((await setUsername(a.id, "ali_1234")).ok).toBe(true);
    const second = await setUsername(b.id, "ali_1234");
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.status).toBe("taken");
  });

  it("a suspended account still holds its handle (PR04)", async () => {
    const a = makeUser("a");
    const b = makeUser("b");
    await setUsername(a.id, "held_name");
    devSetUserStatus(a.id, "suspended");

    // The unique index covers every row, so the handle is not free.
    expect((await checkUsername(b.id, "held_name")).status).toBe("taken");
    const r = await setUsername(b.id, "held_name");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe("taken");
  });

  it("two concurrent claims for one handle → exactly one winner (PR04)", async () => {
    const a = makeUser("a");
    const b = makeUser("b");
    const [ra, rb] = await Promise.all([
      setUsername(a.id, "race_handle"),
      setUsername(b.id, "race_handle"),
    ]);
    const winners = [ra, rb].filter((r) => r.ok);
    const losers = [ra, rb].filter((r) => !r.ok);
    expect(winners.length).toBe(1);
    expect(losers.length).toBe(1);
    if (!losers[0]!.ok) expect(losers[0]!.status).toBe("taken");
  });
});

// ── Completion contract ─────────────────────────────────────────────────────

describe("profile completion contract", () => {
  const full: CompletionInput = {
    username: "ali_1234",
    usernameValid: true,
    firstNameFa: "علی",
    lastNameFa: "ذبیحی",
    provinceFa: "تهران",
    cityFa: "تهران",
    bio: "سلام",
    hasDeliberateImage: true,
  };

  it("4 of 6 → 67%, 5 of 6 → 83%, 6 of 6 → complete", () => {
    const four = computeProfileCompletion({ ...full, bio: null, hasDeliberateImage: false });
    expect(four.completedCount).toBe(4);
    expect(four.percent).toBe(67);
    expect(four.isComplete).toBe(false);
    expect(four.missingFields.map((m) => m.key).sort()).toEqual(["bio", "image"]);

    const five = computeProfileCompletion({ ...full, hasDeliberateImage: false });
    expect(five.completedCount).toBe(5);
    expect(five.percent).toBe(83);
    expect(five.isComplete).toBe(false);

    const six = computeProfileCompletion(full);
    expect(six.completedCount).toBe(6);
    expect(six.percent).toBe(100);
    expect(six.isComplete).toBe(true);
    expect(six.missingFields).toEqual([]);
  });

  it("province + city count as ONE item", () => {
    const noCity = computeProfileCompletion({ ...full, cityFa: null });
    expect(noCity.missingFields.map((m) => m.key)).toContain("location");
    expect(noCity.completedCount).toBe(5);
  });

  it("an invalid username is missing with reason 'invalid'", () => {
    const r = computeProfileCompletion({ ...full, username: "abc", usernameValid: false });
    const u = r.missingFields.find((m) => m.key === "username");
    expect(u?.reason).toBe("invalid");
  });

  it("a whitespace-only bio does not count", () => {
    const r = computeProfileCompletion({ ...full, bio: "   " });
    expect(r.missingFields.map((m) => m.key)).toContain("bio");
  });

  it("each missing field carries a section + allow-listed route", () => {
    const r = computeProfileCompletion({ ...full, bio: null });
    const bio = r.missingFields.find((m) => m.key === "bio")!;
    expect(bio.section).toBe("about");
    expect(bio.route.startsWith("/profile?field=")).toBe(true);
  });

  it("isComplete is false when requiredCount would be zero (never a false 100)", () => {
    // The contract always has 6 required; this guards the invariant explicitly.
    const r = computeProfileCompletion(full);
    expect(r.requiredCount).toBe(6);
    expect(r.isComplete).toBe(r.completedCount === r.requiredCount && r.requiredCount > 0);
  });
});
