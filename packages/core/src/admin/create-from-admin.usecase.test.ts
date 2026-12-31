import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  adminCreateGroup,
  adminCreateInvite,
  adminCreateSession,
  adminCreateUser,
  devResetAdminCreateKeys,
  type AdminCreateContext,
} from "./create-from-admin.usecase";
import { devResetUserStore, devListUsers } from "../auth/dev-store";
import { devResetChannels, devListChannels } from "../channel/dev-store";
import { devResetInviteStore, devListAllInvites } from "../invite/dev-store";
import { devResetPlanStore, devListAllPlans } from "../plan/dev-store";

const prevDev = process.env.AUTH_DEV_MODE;
const prevEnv = process.env.PLANCHIE_ENV;

const ALL: AdminCreateContext = {
  adminId: "admin-1",
  permissions: new Set([
    "admin.user.create",
    "admin.group.manage",
    "admin.invite.manage",
    "admin.calendar.manage",
  ]),
};
const VIEWER: AdminCreateContext = {
  adminId: "admin-2",
  permissions: new Set(["admin.user.read"]),
};

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.PLANCHIE_ENV;
  devResetAdminCreateKeys();
  devResetUserStore();
  devResetChannels();
  devResetInviteStore();
  devResetPlanStore();
});

afterEach(() => {
  if (prevDev === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = prevDev;
  if (prevEnv === undefined) delete process.env.PLANCHIE_ENV;
  else process.env.PLANCHIE_ENV = prevEnv;
});

describe("§5 create-from-admin — users", () => {
  it("creates a plain user with an unverified contact and no password", () => {
    const res = adminCreateUser({ identifier: "09121234567" }, "user-key-0001", ALL);
    expect(res.replayed).toBe(false);
    expect(res.version).toBe(1);
    const row = devListUsers().find((u) => u.id === res.id)!;
    expect(row.role).toBe("user");
    expect(row.status).toBe("active");
    expect(row.handle).toBeNull();
  });

  it("normalizes the identifier with the login canonicalizer (Iran-first E.164)", () => {
    const a = adminCreateUser({ identifier: "09121234567" }, "user-key-0002", ALL);
    expect(a.id).toBeTruthy();
    // The same phone written in E.164 form canonicalizes to the same hash, so
    // the second create is a duplicate conflict — not a second account.
    expect(() =>
      adminCreateUser({ identifier: "+989121234567" }, "user-key-0003", ALL),
    ).toThrow();
  });

  it("rejects a duplicate identifier with a conflict", () => {
    adminCreateUser({ identifier: "09121234567" }, "user-key-0004", ALL);
    expect(() => adminCreateUser({ identifier: "09121234567" }, "user-key-0005", ALL)).toThrow();
  });

  it("is idempotent on the request key — a retry never creates a second user", () => {
    const first = adminCreateUser({ identifier: "09121234567" }, "same-user-key", ALL);
    const second = adminCreateUser({ identifier: "09121234567" }, "same-user-key", ALL);
    expect(second.replayed).toBe(true);
    expect(second.id).toBe(first.id);
    expect(devListUsers().filter((u) => u.id === first.id)).toHaveLength(1);
  });

  it("requires the admin.user.create permission", () => {
    expect(() => adminCreateUser({ identifier: "09121234567" }, "user-key-0006", VIEWER)).toThrow();
  });

  it("rejects a short request key", () => {
    expect(() => adminCreateUser({ identifier: "09121234567" }, "short", ALL)).toThrow();
  });

  it("rejects an invalid identifier", () => {
    expect(() => adminCreateUser({ identifier: "not-an-identifier" }, "user-key-0007", ALL)).toThrow();
  });

  it("validates an optional handle with the self-service rules", () => {
    expect(() =>
      adminCreateUser({ identifier: "09121234567", handle: "a" }, "user-key-0008", ALL),
    ).toThrow();
  });
});

describe("§5 create-from-admin — groups", () => {
  it("creates a group with a normalized handle", () => {
    const res = adminCreateGroup(
      { handle: "@Tehran_Walks", name: "پیاده‌روی تهران" },
      "group-key-0001",
      ALL,
    );
    expect(res.replayed).toBe(false);
    const row = devListChannels().find((c) => c.id === res.id)!;
    expect(row.handle).toBe("tehran_walks");
    expect(row.ownerId).toBe("admin-1");
  });

  it("is idempotent on the request key", () => {
    const first = adminCreateGroup({ handle: "walk", name: "پیاده‌روی" }, "same-group-key", ALL);
    const second = adminCreateGroup({ handle: "walk", name: "پیاده‌روی" }, "same-group-key", ALL);
    expect(second.replayed).toBe(true);
    expect(second.id).toBe(first.id);
  });

  it("rejects a duplicate handle with a conflict", () => {
    adminCreateGroup({ handle: "walk", name: "پیاده‌روی" }, "group-key-0002", ALL);
    expect(() =>
      adminCreateGroup({ handle: "walk", name: "پیاده‌روی دوم" }, "group-key-0003", ALL),
    ).toThrow();
  });

  it("requires the admin.group.manage permission", () => {
    expect(() => adminCreateGroup({ handle: "walk", name: "پیاده‌روی" }, "group-key-0004", VIEWER)).toThrow();
  });
});

describe("§5 create-from-admin — invitations", () => {
  it("creates an invitation for an existing plan and records the admin as creator", async () => {
    const plan = adminCreateSession(
      { title: "جلسهٔ آزمایشی", startsAt: "2026-12-30T10:00:00.000Z" },
      "session-key-0001",
      ALL,
    );
    const res = await adminCreateInvite(
      { planId: plan.id, title: "دعوت آزمایشی" },
      "invite-key-0001",
      ALL,
    );
    expect(res.replayed).toBe(false);
    const row = devListAllInvites().find((i) => i.id === res.id)!;
    expect(row.planId).toBe(plan.id);
    expect(row.createdBy).toBe("admin-1");
  });

  it("is idempotent on the request key", async () => {
    const plan = adminCreateSession(
      { title: "جلسهٔ آزمایشی", startsAt: "2026-12-30T10:00:00.000Z" },
      "session-key-0002",
      ALL,
    );
    const first = await adminCreateInvite({ planId: plan.id, title: "دعوت" }, "same-invite-key", ALL);
    const second = await adminCreateInvite({ planId: plan.id, title: "دعوت" }, "same-invite-key", ALL);
    expect(second.replayed).toBe(true);
    expect(second.id).toBe(first.id);
  });

  it("rejects an unknown plan", async () => {
    await expect(
      adminCreateInvite({ planId: "missing-plan", title: "دعوت" }, "invite-key-0002", ALL),
    ).rejects.toThrow();
  });

  it("requires the admin.invite.manage permission", async () => {
    await expect(
      adminCreateInvite({ planId: "x", title: "دعوت" }, "invite-key-0003", VIEWER),
    ).rejects.toThrow();
  });
});

describe("§5 create-from-admin — calendar sessions", () => {
  it("schedules a draft plan with a start time", () => {
    const res = adminCreateSession(
      { title: "جلسهٔ آزمایشی", startsAt: "2026-12-30T10:00:00.000Z" },
      "session-key-0003",
      ALL,
    );
    expect(res.replayed).toBe(false);
    const row = devListAllPlans().find((p) => p.id === res.id)!;
    expect(row.status).toBe("draft");
    expect(row.startsAt).toBe("2026-12-30T10:00:00.000Z");
  });

  it("is idempotent on the request key", () => {
    const first = adminCreateSession(
      { title: "جلسه", startsAt: "2026-12-30T10:00:00.000Z" },
      "same-session-key",
      ALL,
    );
    const second = adminCreateSession(
      { title: "جلسه", startsAt: "2026-12-30T10:00:00.000Z" },
      "same-session-key",
      ALL,
    );
    expect(second.replayed).toBe(true);
    expect(second.id).toBe(first.id);
  });

  it("rejects an end before the start", () => {
    expect(() =>
      adminCreateSession(
        {
          title: "جلسه",
          startsAt: "2026-12-30T10:00:00.000Z",
          endsAt: "2026-12-30T09:00:00.000Z",
        },
        "session-key-0004",
        ALL,
      ),
    ).toThrow();
  });

  it("requires the admin.calendar.manage permission", () => {
    expect(() =>
      adminCreateSession(
        { title: "جلسه", startsAt: "2026-12-30T10:00:00.000Z" },
        "session-key-0005",
        VIEWER,
      ),
    ).toThrow();
  });
});
