import { beforeEach, describe, expect, it } from "vitest";
import { devResetNotifications } from "./dev-store";
import { createNotification, listMyDeliveries } from "./notification.usecase";
import { processPendingDeliveries } from "./delivery.usecase";

const U1 = "user-1";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  devResetNotifications();
});

describe("processPendingDeliveries (ST03 worker)", () => {
  it("drains a pending external delivery and marks it sent", async () => {
    // Default preference: email disabled → the email row is skipped at creation.
    // Enable email first so the row is queued as pending.
    const { updateMyNotificationPreference } = await import("./notification.usecase");
    await updateMyNotificationPreference(U1, { emailEnabled: true });

    const { notification } = await createNotification({
      userId: U1,
      kind: "system",
      title: "سلام",
      body: "متن",
      dedupeKey: "worker-1",
      channels: ["in_app", "email"],
    });

    const before = await listMyDeliveries(notification.id, U1);
    const emailBefore = before.find((d) => d.channel === "email");
    expect(emailBefore?.status).toBe("pending");

    const result = await processPendingDeliveries();
    expect(result.processed).toBeGreaterThanOrEqual(1);
    expect(result.sent).toBeGreaterThanOrEqual(1);

    const after = await listMyDeliveries(notification.id, U1);
    const emailAfter = after.find((d) => d.channel === "email");
    expect(emailAfter?.status).toBe("sent");
    expect(emailAfter?.attempts).toBe(1);
  });

  it("is idempotent — a second run does not re-send a sent delivery", async () => {
    const { updateMyNotificationPreference } = await import("./notification.usecase");
    await updateMyNotificationPreference(U1, { emailEnabled: true });
    await createNotification({
      userId: U1,
      kind: "system",
      title: "سلام",
      body: "متن",
      dedupeKey: "worker-2",
      channels: ["in_app", "email"],
    });

    const first = await processPendingDeliveries();
    expect(first.sent).toBeGreaterThanOrEqual(1);
    const second = await processPendingDeliveries();
    expect(second.processed).toBe(0);
    expect(second.sent).toBe(0);
  });

  it("a duplicate createNotification does not re-queue an already-sent delivery", async () => {
    const { updateMyNotificationPreference } = await import("./notification.usecase");
    await updateMyNotificationPreference(U1, { emailEnabled: true });
    const input = {
      userId: U1,
      kind: "system" as const,
      title: "سلام",
      body: "متن",
      dedupeKey: "worker-dup",
      channels: ["in_app", "email"] as ("in_app" | "email")[],
    };
    const { notification } = await createNotification(input);
    await processPendingDeliveries();

    const sent = (await listMyDeliveries(notification.id, U1)).find((d) => d.channel === "email");
    expect(sent?.status).toBe("sent");

    // A re-run scheduler tick calls createNotification again with the same key.
    const again = await createNotification(input);
    expect(again.created).toBe(false);
    const after = (await listMyDeliveries(notification.id, U1)).find((d) => d.channel === "email");
    expect(after?.status).toBe("sent");
    expect(after?.attempts).toBe(1);

    // The worker must not send it a second time.
    const rerun = await processPendingDeliveries();
    expect(rerun.processed).toBe(0);
  });

  it("re-reads the preference at send time and skips a muted channel", async () => {
    const { updateMyNotificationPreference } = await import("./notification.usecase");
    await updateMyNotificationPreference(U1, { emailEnabled: true });
    const { notification } = await createNotification({
      userId: U1,
      kind: "system",
      title: "سلام",
      body: "متن",
      dedupeKey: "worker-3",
      channels: ["in_app", "email"],
    });

    // The user disables email AFTER the notification was queued.
    await updateMyNotificationPreference(U1, { emailEnabled: false });

    const result = await processPendingDeliveries();
    expect(result.skipped).toBeGreaterThanOrEqual(1);

    const after = await listMyDeliveries(notification.id, U1);
    const emailAfter = after.find((d) => d.channel === "email");
    expect(emailAfter?.status).toBe("skipped");
    expect(emailAfter?.lastError).toBe("channel_disabled");
  });
});
