import { describe, expect, it } from "vitest";
import { notificationCategory, CATEGORY_LABEL } from "./category";
import { NOTIFICATION_KINDS } from "./notification.usecase";

describe("notification category", () => {
  it("classifies platform/team kinds as messages", () => {
    expect(notificationCategory("system")).toBe("messages");
    expect(notificationCategory("group_broadcast")).toBe("messages");
    expect(notificationCategory("review_result")).toBe("messages");
  });

  it("classifies plan-activity kinds as alerts", () => {
    expect(notificationCategory("plan_invite")).toBe("alerts");
    expect(notificationCategory("plan_reminder")).toBe("alerts");
    expect(notificationCategory("membership_approved")).toBe("alerts");
    expect(notificationCategory("ticket_issued")).toBe("alerts");
  });

  it("assigns every known kind to exactly one category", () => {
    for (const kind of NOTIFICATION_KINDS) {
      const cat = notificationCategory(kind);
      expect(cat === "messages" || cat === "alerts").toBe(true);
    }
  });

  it("has Persian labels for both tabs", () => {
    expect(CATEGORY_LABEL.messages).toBe("پیام‌ها");
    expect(CATEGORY_LABEL.alerts).toBe("اعلان‌ها");
  });
});
