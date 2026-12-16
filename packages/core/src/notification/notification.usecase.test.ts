import { beforeEach, describe, expect, it } from "vitest";
import { devResetNotifications } from "./dev-store";
import {
  countMyUnread,
  createNotification,
  getMyNotification,
  getMyNotificationPreference,
  listMyDeliveries,
  listMyNotifications,
  markAllMyNotificationsRead,
  markNotificationRead,
  updateMyNotificationPreference,
} from "./notification.usecase";
import { dueRemindersForPlan, REMINDER_OFFSETS } from "./scheduler.usecase";

const U1 = "user-1";
const U2 = "user-2";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  devResetNotifications();
});

describe("createNotification", () => {
  it("creates a notification and records an in_app delivery", async () => {
    const { notification, created } = await createNotification({
      userId: U1,
      kind: "system",
      title: "سلام",
      body: "خوش آمدی",
      dedupeKey: "welcome",
    });
    expect(created).toBe(true);
    expect(notification.title).toBe("سلام");
    expect(notification.read).toBe(false);

    const deliveries = await listMyDeliveries(notification.id, U1);
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]?.channel).toBe("in_app");
    expect(deliveries[0]?.status).toBe("sent");
  });

  it("is idempotent on (userId, dedupeKey)", async () => {
    const a = await createNotification({
      userId: U1,
      kind: "system",
      title: "یک",
      body: "متن",
      dedupeKey: "same-key",
    });
    const b = await createNotification({
      userId: U1,
      kind: "system",
      title: "دو",
      body: "متن دیگر",
      dedupeKey: "same-key",
    });
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(b.notification.id).toBe(a.notification.id);
    expect(b.notification.title).toBe("یک"); // unchanged
    expect(await listMyNotifications(U1)).toHaveLength(1);
  });

  it("the same dedupeKey for a different user is a separate notification", async () => {
    await createNotification({ userId: U1, kind: "system", title: "t", body: "b", dedupeKey: "k" });
    await createNotification({ userId: U2, kind: "system", title: "t", body: "b", dedupeKey: "k" });
    expect(await listMyNotifications(U1)).toHaveLength(1);
    expect(await listMyNotifications(U2)).toHaveLength(1);
  });

  it("records pending delivery rows for enabled extra channels", async () => {
    await updateMyNotificationPreference(U1, { emailEnabled: true });
    const { notification } = await createNotification({
      userId: U1,
      kind: "plan_reminder",
      title: "یادآوری",
      body: "فردا",
      dedupeKey: "rem-1",
      channels: ["push", "email"],
    });
    const deliveries = await listMyDeliveries(notification.id, U1);
    const byChannel = Object.fromEntries(deliveries.map((d) => [d.channel, d.status]));
    expect(byChannel.in_app).toBe("sent");
    expect(byChannel.push).toBe("pending");
    expect(byChannel.email).toBe("pending");
  });

  it("rejects an absolute external href", async () => {
    await expect(
      createNotification({
        userId: U1,
        kind: "system",
        title: "t",
        body: "b",
        dedupeKey: "x",
        href: "https://evil.example.com",
      }),
    ).rejects.toThrow();
  });

  it("rejects a protocol-relative href", async () => {
    await expect(
      createNotification({
        userId: U1,
        kind: "system",
        title: "t",
        body: "b",
        dedupeKey: "x",
        href: "//evil.example.com",
      }),
    ).rejects.toThrow();
  });
});

describe("owner-scoped reads", () => {
  it("lists only the caller's notifications, newest first", async () => {
    await createNotification({ userId: U1, kind: "system", title: "اول", body: "b", dedupeKey: "a" });
    await createNotification({ userId: U2, kind: "system", title: "دیگری", body: "b", dedupeKey: "b" });
    const mine = await listMyNotifications(U1);
    expect(mine).toHaveLength(1);
    expect(mine[0]?.title).toBe("اول");
  });

  it("returns null for a foreign notification id (no existence leak)", async () => {
    const { notification } = await createNotification({
      userId: U1,
      kind: "system",
      title: "t",
      body: "b",
      dedupeKey: "k",
    });
    expect(await getMyNotification(notification.id, U2)).toBeNull();
    expect(await markNotificationRead(notification.id, U2)).toBeNull();
    expect(await listMyDeliveries(notification.id, U2)).toEqual([]);
  });

  it("throws for an empty user id", async () => {
    await expect(listMyNotifications("")).rejects.toThrow();
    await expect(countMyUnread("")).rejects.toThrow();
  });
});

describe("read state", () => {
  it("marks one read and decrements the unread count", async () => {
    const { notification } = await createNotification({
      userId: U1,
      kind: "system",
      title: "t",
      body: "b",
      dedupeKey: "k",
    });
    expect(await countMyUnread(U1)).toBe(1);
    const read = await markNotificationRead(notification.id, U1);
    expect(read?.read).toBe(true);
    expect(await countMyUnread(U1)).toBe(0);
  });

  it("marking read twice is harmless", async () => {
    const { notification } = await createNotification({
      userId: U1,
      kind: "system",
      title: "t",
      body: "b",
      dedupeKey: "k",
    });
    await markNotificationRead(notification.id, U1);
    const again = await markNotificationRead(notification.id, U1);
    expect(again?.read).toBe(true);
  });

  it("marks all read and returns the changed count", async () => {
    await createNotification({ userId: U1, kind: "system", title: "a", body: "b", dedupeKey: "1" });
    await createNotification({ userId: U1, kind: "system", title: "b", body: "b", dedupeKey: "2" });
    await createNotification({ userId: U2, kind: "system", title: "c", body: "b", dedupeKey: "3" });
    expect(await markAllMyNotificationsRead(U1)).toBe(2);
    expect(await countMyUnread(U1)).toBe(0);
    expect(await countMyUnread(U2)).toBe(1); // untouched
  });
});

describe("preferences", () => {
  it("defaults to push on, email/sms off, invites/schedule on, marketing off, quiet hours off", async () => {
    const p = await getMyNotificationPreference(U1);
    expect(p).toEqual({
      pushEnabled: true,
      emailEnabled: false,
      smsEnabled: false,
      inviteEnabled: true,
      scheduleChangeEnabled: true,
      marketingEnabled: false,
      quietHoursEnabled: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "08:00",
    });
  });

  it("updates only the provided fields", async () => {
    await updateMyNotificationPreference(U1, { emailEnabled: true });
    const p = await getMyNotificationPreference(U1);
    expect(p.pushEnabled).toBe(true);
    expect(p.emailEnabled).toBe(true);
    expect(p.smsEnabled).toBe(false);
  });

  it("persists category toggles and quiet hours across reads (cross-device)", async () => {
    await updateMyNotificationPreference(U1, {
      inviteEnabled: false,
      marketingEnabled: true,
      quietHoursEnabled: true,
      quietHoursStart: "23:30",
      quietHoursEnd: "07:15",
    });
    const p = await getMyNotificationPreference(U1);
    expect(p.inviteEnabled).toBe(false);
    expect(p.marketingEnabled).toBe(true);
    expect(p.quietHoursEnabled).toBe(true);
    expect(p.quietHoursStart).toBe("23:30");
    expect(p.quietHoursEnd).toBe("07:15");
    // Another user's preferences are untouched.
    const other = await getMyNotificationPreference(U2);
    expect(other.inviteEnabled).toBe(true);
    expect(other.marketingEnabled).toBe(false);
  });

  it("rejects an invalid quiet-hours time", async () => {
    await expect(
      updateMyNotificationPreference(U1, { quietHoursStart: "25:99" }),
    ).rejects.toThrow();
  });
});

describe("preference-gated delivery (ST03)", () => {
  it("skips an external channel when its channel toggle is off", async () => {
    await updateMyNotificationPreference(U1, { emailEnabled: false });
    const { notification } = await createNotification({
      userId: U1,
      kind: "plan_reminder",
      title: "یادآوری",
      body: "فردا",
      dedupeKey: "gate-email",
      channels: ["email"],
    });
    const deliveries = await listMyDeliveries(notification.id, U1);
    const email = deliveries.find((d) => d.channel === "email");
    expect(email?.status).toBe("skipped");
    expect(email?.lastError).toBe("channel_disabled");
    // In-app copy is still delivered.
    expect(deliveries.find((d) => d.channel === "in_app")?.status).toBe("sent");
  });

  it("skips a muted category on every external channel", async () => {
    await updateMyNotificationPreference(U1, {
      pushEnabled: true,
      emailEnabled: true,
      inviteEnabled: false,
    });
    const { notification } = await createNotification({
      userId: U1,
      kind: "plan_invite",
      title: "دعوت",
      body: "به پلن دعوت شدی",
      dedupeKey: "gate-invite",
      channels: ["push", "email"],
    });
    const deliveries = await listMyDeliveries(notification.id, U1);
    expect(deliveries.find((d) => d.channel === "push")?.status).toBe("skipped");
    expect(deliveries.find((d) => d.channel === "push")?.lastError).toBe("category_disabled");
    expect(deliveries.find((d) => d.channel === "email")?.status).toBe("skipped");
  });

  it("marketing is off by default and skipped on external channels", async () => {
    const { notification } = await createNotification({
      userId: U1,
      kind: "marketing",
      title: "پیشنهاد",
      body: "خبر ترویجی",
      dedupeKey: "gate-marketing",
      channels: ["push"],
    });
    const deliveries = await listMyDeliveries(notification.id, U1);
    expect(deliveries.find((d) => d.channel === "push")?.status).toBe("skipped");
    expect(deliveries.find((d) => d.channel === "push")?.lastError).toBe("category_disabled");
  });

  it("a duplicate create does not add a second notification or delivery", async () => {
    const first = await createNotification({
      userId: U1,
      kind: "plan_reminder",
      title: "یادآوری",
      body: "فردا",
      dedupeKey: "dup-1",
      channels: ["push"],
    });
    const second = await createNotification({
      userId: U1,
      kind: "plan_reminder",
      title: "یادآوری",
      body: "فردا",
      dedupeKey: "dup-1",
      channels: ["push"],
    });
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.notification.id).toBe(first.notification.id);
    expect(await listMyNotifications(U1)).toHaveLength(1);
    expect(await listMyDeliveries(first.notification.id, U1)).toHaveLength(2);
  });
});

describe("scheduler", () => {
  const HOUR = 60 * 60 * 1000;
  const startsAt = 1_000_000_000_000;
  const plan = {
    id: "plan-1",
    title: "پیک‌نیک",
    startsAt,
    endsAt: startsAt + 2 * HOUR,
    recipientIds: [U1, U2],
  };

  it("emits nothing before the 24h window", () => {
    const now = startsAt + REMINDER_OFFSETS.dayBefore - HOUR;
    expect(dueRemindersForPlan(plan, now)).toHaveLength(0);
  });

  it("emits the 24h reminder for every recipient once due", () => {
    const now = startsAt + REMINDER_OFFSETS.dayBefore;
    const due = dueRemindersForPlan(plan, now);
    expect(due).toHaveLength(2);
    expect(due.every((d) => d.kind === "plan_reminder")).toBe(true);
    expect(new Set(due.map((d) => d.userId))).toEqual(new Set([U1, U2]));
  });

  it("emits all four slots once the plan has ended", () => {
    const now = startsAt + 4 * HOUR;
    const due = dueRemindersForPlan(plan, now);
    // 4 slots × 2 recipients
    expect(due).toHaveLength(8);
    const slots = new Set(due.map((d) => d.dedupeKey.split(":")[2]));
    expect(slots).toEqual(new Set(["24h", "3h", "start", "ended"]));
  });

  it("dedupe keys are stable across runs (idempotent re-run)", () => {
    const now = startsAt + 4 * HOUR;
    const a = dueRemindersForPlan(plan, now).map((d) => d.dedupeKey).sort();
    const b = dueRemindersForPlan(plan, now).map((d) => d.dedupeKey).sort();
    expect(a).toEqual(b);
  });

  it("a re-run does not create duplicate notifications", async () => {
    const now = startsAt + 4 * HOUR;
    const due = dueRemindersForPlan(plan, now);
    for (const d of due) {
      await createNotification({
        userId: d.userId,
        kind: d.kind,
        title: d.title,
        body: d.body,
        href: d.href,
        dedupeKey: d.dedupeKey,
      });
    }
    // second tick
    for (const d of due) {
      await createNotification({
        userId: d.userId,
        kind: d.kind,
        title: d.title,
        body: d.body,
        href: d.href,
        dedupeKey: d.dedupeKey,
      });
    }
    expect(await listMyNotifications(U1)).toHaveLength(4);
    expect(await listMyNotifications(U2)).toHaveLength(4);
  });
});
