import { describe, expect, it } from "vitest";
import { isPassportOpenParam } from "./open-param";

describe("PS01: پارامتر باز شدن گذرنامه", () => {
  it("مقدار ۱ یا true را باز می‌کند", () => {
    expect(isPassportOpenParam("1")).toBe(true);
    expect(isPassportOpenParam("true")).toBe(true);
    expect(isPassportOpenParam(["1", "0"])).toBe(true);
  });

  it("مقدار خالی یا نامعتبر را باز نمی‌کند", () => {
    expect(isPassportOpenParam(undefined)).toBe(false);
    expect(isPassportOpenParam("")).toBe(false);
    expect(isPassportOpenParam("0")).toBe(false);
    expect(isPassportOpenParam("false")).toBe(false);
    expect(isPassportOpenParam(["0"])).toBe(false);
  });
});
