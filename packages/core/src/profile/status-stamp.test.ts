import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { devCreateUser, devResetUserStore } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "./dev-store";
import { setUsername } from "./username.usecase";
import { getReadyStamp, syncReadyStamp, READY_STAMP } from "./status-stamp.usecase";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.NODE_ENV;
  devResetUserStore();
  devResetProfileStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
  devResetUserStore();
  devResetProfileStore();
});

function makeUser(): string {
  const u = devCreateUser({ identifierHash: `hash-${Math.random()}`, isEmail: false });
  return u.id;
}

/** Fill every completion criterion for a user. */
async function completeProfile(userId: string): Promise<void> {
  await setUsername(userId, "ali_ready_01");
  devUpsertProfile(userId, {
    firstNameFa: "علی",
    lastNameFa: "رضایی",
    provinceFa: "تهران",
    cityFa: "تهران",
    bio: "عاشق تجربه‌های تازه و پلن‌های جمعی",
    avatarUrl: "/brand/avatars/01-thoughtful-man.webp",
  });
}

describe("ready stamp (آماده به کار)", () => {
  it("is not awarded while the profile is incomplete", async () => {
    const userId = makeUser();
    const stamp = await syncReadyStamp(userId);
    expect(stamp).toBeNull();
    expect(await getReadyStamp(userId)).toBeNull();
  });

  it("is awarded at 100% completion even with zero experiences", async () => {
    const userId = makeUser();
    await completeProfile(userId);
    const stamp = await syncReadyStamp(userId);
    expect(stamp).not.toBeNull();
    expect(stamp!.stampType).toBe(READY_STAMP);
    expect(stamp!.firstCompletedAt).toBeGreaterThan(0);
  });

  it("is idempotent — re-syncing keeps the original firstCompletedAt", async () => {
    const userId = makeUser();
    await completeProfile(userId);
    const first = await syncReadyStamp(userId);
    const second = await syncReadyStamp(userId);
    expect(second!.firstCompletedAt).toBe(first!.firstCompletedAt);
  });

  it("stays earned after the profile later becomes incomplete (milestone, not gate)", async () => {
    const userId = makeUser();
    await completeProfile(userId);
    const earned = await syncReadyStamp(userId);
    expect(earned).not.toBeNull();
    // Remove the bio → profile no longer complete.
    devUpsertProfile(userId, { bio: null });
    const after = await syncReadyStamp(userId);
    expect(after).not.toBeNull();
    expect(after!.firstCompletedAt).toBe(earned!.firstCompletedAt);
  });
});
