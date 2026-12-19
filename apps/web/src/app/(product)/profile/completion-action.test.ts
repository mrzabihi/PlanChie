import { describe, expect, it } from "vitest";
import { computeProfileCompletion } from "@planchie/core";
import { nextCompletionAction } from "./completion-action";

const full = {
  username: "ali",
  usernameValid: true,
  firstNameFa: "علی",
  lastNameFa: "ذبیحی",
  provinceFa: "تهران",
  cityFa: "تهران",
  bio: "سلام",
  hasDeliberateImage: true,
};

describe("nextCompletionAction (PR01)", () => {
  it("returns null when the profile is complete", () => {
    expect(nextCompletionAction(computeProfileCompletion(full))).toBeNull();
  });

  it("returns exactly ONE action — the first missing field — with its deep link", () => {
    const completion = computeProfileCompletion({
      ...full,
      username: null,
      bio: null,
      hasDeliberateImage: false,
    });
    const action = nextCompletionAction(completion);
    expect(action).not.toBeNull();
    expect(action!.label).toBe("نام کاربری");
    expect(action!.route).toBe("/profile?field=username#identity");
    // 3 missing → 2 remaining after the single action.
    expect(action!.remaining).toBe(2);
  });

  it("reports zero remaining when only one field is missing", () => {
    const action = nextCompletionAction(computeProfileCompletion({ ...full, bio: null }));
    expect(action).toEqual({ label: "دربارهٔ من", route: "/profile?field=bio#identity", remaining: 0 });
  });
});
