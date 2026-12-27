/**
 * PWA name contract — the installed app name, short name and manifest
 * direction must match the single brand constant exactly.
 *
 * Brand name is the 9-character string `PlanChie?` (Latin `?`, U+003F).
 * `dir: "auto"` keeps the Latin name LTR while the Persian description stays
 * RTL; an RTL manifest direction would push the trailing `?` to the start.
 */
import { describe, expect, it } from "vitest";
import manifest from "./manifest";
import { BRAND_NAME_EN } from "@/lib/brand";

describe("PWA manifest brand name", () => {
  const m = manifest();

  it("brand constant is exactly the 9-character `PlanChie?`", () => {
    expect(BRAND_NAME_EN).toBe("PlanChie?");
    expect(BRAND_NAME_EN).toHaveLength(9);
    expect(BRAND_NAME_EN.charCodeAt(8)).toBe(0x3f); // Latin question mark
  });

  it("name and short_name equal the brand constant", () => {
    expect(m.name).toBe(BRAND_NAME_EN);
    expect(m.short_name).toBe(BRAND_NAME_EN);
  });

  it("uses dir auto so the Latin name renders LTR inside the Persian manifest", () => {
    expect(m.dir).toBe("auto");
    expect(m.lang).toBe("fa-IR");
  });

  it("keeps the install identity stable (start_url, scope, display)", () => {
    expect(m.start_url).toBe("/home");
    expect(m.scope).toBe("/");
    expect(m.display).toBe("standalone");
  });
});
