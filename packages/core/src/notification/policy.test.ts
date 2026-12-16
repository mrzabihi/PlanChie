import { describe, expect, it } from "vitest";
import {
  categoryGroupForKind,
  externalChannelSuppression,
  isInQuietHours,
  isKindAllowedByPreference,
  isUrgentKind,
  isValidQuietTime,
  localMinutesOfDay,
  parseQuietTime,
  type DeliveryPreference,
} from "./policy";

function pref(overrides: Partial<DeliveryPreference> = {}): DeliveryPreference {
  return {
    pushEnabled: true,
    emailEnabled: true,
    smsEnabled: true,
    inviteEnabled: true,
    scheduleChangeEnabled: true,
    marketingEnabled: false,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "08:00",
    ...overrides,
  };
}

describe("quiet-hours parsing", () => {
  it("accepts valid HH:MM and rejects invalid values", () => {
    expect(isValidQuietTime("00:00")).toBe(true);
    expect(isValidQuietTime("23:59")).toBe(true);
    expect(isValidQuietTime("24:00")).toBe(false);
    expect(isValidQuietTime("9:00")).toBe(false);
    expect(isValidQuietTime("22:60")).toBe(false);
    expect(isValidQuietTime("")).toBe(false);
  });

  it("parses to minutes since midnight", () => {
    expect(parseQuietTime("22:00")).toBe(1320);
    expect(parseQuietTime("08:30")).toBe(510);
    expect(parseQuietTime("bad")).toBeNull();
  });
});

describe("category groups", () => {
  it("maps kinds to their preference group", () => {
    expect(categoryGroupForKind("plan_invite")).toBe("invite");
    expect(categoryGroupForKind("plan_reminder")).toBe("schedule");
    expect(categoryGroupForKind("plan_cancelled")).toBe("schedule");
    expect(categoryGroupForKind("marketing")).toBe("marketing");
    expect(categoryGroupForKind("ticket_issued")).toBe("other");
    expect(categoryGroupForKind("system")).toBe("other");
  });

  it("respects each category toggle independently", () => {
    const p = pref({ inviteEnabled: false, scheduleChangeEnabled: true, marketingEnabled: false });
    expect(isKindAllowedByPreference("plan_invite", p)).toBe(false);
    expect(isKindAllowedByPreference("plan_reminder", p)).toBe(true);
    expect(isKindAllowedByPreference("marketing", p)).toBe(false);
    expect(isKindAllowedByPreference("ticket_issued", p)).toBe(true);
  });
});

describe("quiet hours window", () => {
  // 2026-12-16 12:00 UTC = 15:30 Asia/Tehran (UTC+3:30)
  const noonUtc = new Date("2026-12-16T12:00:00.000Z");
  // 2026-12-16 20:00 UTC = 23:30 Asia/Tehran
  const lateUtc = new Date("2026-12-16T20:00:00.000Z");
  // 2026-12-16 05:00 UTC = 08:30 Asia/Tehran
  const morningUtc = new Date("2026-12-16T05:00:00.000Z");

  it("computes local minutes in Asia/Tehran", () => {
    expect(localMinutesOfDay(noonUtc, "Asia/Tehran")).toBe(15 * 60 + 30);
    expect(localMinutesOfDay(lateUtc, "Asia/Tehran")).toBe(23 * 60 + 30);
  });

  it("is false when quiet hours are disabled", () => {
    expect(isInQuietHours(pref({ quietHoursEnabled: false }), lateUtc)).toBe(false);
  });

  it("detects a window that wraps past midnight", () => {
    const p = pref({ quietHoursEnabled: true, quietHoursStart: "22:00", quietHoursEnd: "08:00" });
    expect(isInQuietHours(p, lateUtc)).toBe(true); // 23:30
    expect(isInQuietHours(p, morningUtc)).toBe(false); // 08:30
    expect(isInQuietHours(p, noonUtc)).toBe(false); // 15:30
  });

  it("detects a same-day window", () => {
    const p = pref({ quietHoursEnabled: true, quietHoursStart: "14:00", quietHoursEnd: "16:00" });
    expect(isInQuietHours(p, noonUtc)).toBe(true); // 15:30
    expect(isInQuietHours(p, lateUtc)).toBe(false);
  });

  it("fails open on an invalid or zero-length window", () => {
    expect(
      isInQuietHours(pref({ quietHoursEnabled: true, quietHoursStart: "bad" }), lateUtc),
    ).toBe(false);
    expect(
      isInQuietHours(
        pref({ quietHoursEnabled: true, quietHoursStart: "22:00", quietHoursEnd: "22:00" }),
        lateUtc,
      ),
    ).toBe(false);
  });
});

describe("external channel suppression", () => {
  const lateUtc = new Date("2026-12-16T20:00:00.000Z"); // 23:30 Tehran

  it("allows delivery when everything is on and not quiet", () => {
    const p = pref({ marketingEnabled: true });
    expect(externalChannelSuppression("plan_reminder", "push", p, new Date("2026-12-16T12:00:00Z"))).toBeNull();
  });

  it("suppresses a disabled channel", () => {
    const p = pref({ emailEnabled: false });
    expect(externalChannelSuppression("plan_reminder", "email", p, new Date("2026-12-16T12:00:00Z"))).toBe(
      "channel_disabled",
    );
  });

  it("suppresses a muted category before checking the channel", () => {
    const p = pref({ inviteEnabled: false, pushEnabled: false });
    expect(externalChannelSuppression("plan_invite", "push", p, new Date("2026-12-16T12:00:00Z"))).toBe(
      "category_disabled",
    );
  });

  it("suppresses non-urgent kinds during quiet hours", () => {
    const p = pref({ quietHoursEnabled: true });
    expect(externalChannelSuppression("plan_reminder", "push", p, lateUtc)).toBe("quiet_hours");
    expect(externalChannelSuppression("marketing", "push", pref({ quietHoursEnabled: true, marketingEnabled: true }), lateUtc)).toBe(
      "quiet_hours",
    );
  });

  it("lets urgent kinds bypass quiet hours", () => {
    const p = pref({ quietHoursEnabled: true });
    expect(isUrgentKind("plan_started")).toBe(true);
    expect(isUrgentKind("plan_cancelled")).toBe(true);
    expect(externalChannelSuppression("plan_started", "push", p, lateUtc)).toBeNull();
    expect(externalChannelSuppression("plan_cancelled", "push", p, lateUtc)).toBeNull();
  });
});
