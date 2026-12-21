import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan } from "./create-draft.usecase";
import {
  addCollaborator,
  listCollaborators,
  removeCollaborator,
  searchPeople,
  setCollaboratorRole,
} from "./collaborator.usecase";
import { devResetCollaboratorStore } from "./collaborator.dev-store";
import { devCreateUser, devResetUserStore, devSetUserHandle } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "../profile/dev-store";
import { updateMyVisibility } from "../profile/visibility.usecase";
import { devResetPlanStore } from "./dev-store";

/**
 * Gap G2 — «با چه کسانی» people picker.
 *
 * Covers: host-only authorization, self-add rejection, real-account requirement,
 * idempotent add, role change, removal, and search excluding the caller and
 * existing collaborators. Dev no-DB path (same logic the DB path runs).
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
  devResetPlanStore();
  devResetCollaboratorStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

async function makePlan(hostId = HOST) {
  const { id } = await createDraftPlan({ title: "پلن تست همکار" }, { userId: hostId });
  return id;
}

function makePerson(name: string, handle: string) {
  const u = devCreateUser({ identifierHash: `hash_${handle}`, isEmail: false, displayName: name });
  devSetUserHandle(u.id, handle);
  devUpsertProfile(u.id, { firstNameFa: name });
  return u;
}

describe("collaborators — authorization", () => {
  it("rejects a non-host adding a collaborator", async () => {
    const planId = await makePlan();
    const other = makePerson("دیگری", "other");
    const target = makePerson("هدف", "target");
    await expect(addCollaborator(planId, target.id, "co_host", other.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects adding yourself", async () => {
    const planId = await makePlan();
    await expect(addCollaborator(planId, HOST, "co_host", HOST)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("rejects a target that is not a real account", async () => {
    const planId = await makePlan();
    await expect(
      addCollaborator(planId, "00000000-0000-4000-8000-00000000dead", "co_host", HOST),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects a non-host changing a role", async () => {
    const planId = await makePlan();
    const other = makePerson("دیگری", "other2");
    const target = makePerson("هدف", "target2");
    await addCollaborator(planId, target.id, "co_host", HOST);
    await expect(
      setCollaboratorRole(planId, target.id, "assistant", other.id),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects a non-host removing a collaborator", async () => {
    const planId = await makePlan();
    const other = makePerson("دیگری", "other3");
    const target = makePerson("هدف", "target3");
    await addCollaborator(planId, target.id, "co_host", HOST);
    await expect(removeCollaborator(planId, target.id, other.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("collaborators — lifecycle", () => {
  it("adds a real account and lists it with public identity", async () => {
    const planId = await makePlan();
    const target = makePerson("سارا", "sara");
    const added = await addCollaborator(planId, target.id, "co_host", HOST);
    expect(added.role).toBe("co_host");
    expect(added.status).toBe("invited");
    expect(added.displayName).toBe("سارا");
    expect(added.handle).toBe("sara");

    const list = await listCollaborators(planId, { userId: HOST });
    expect(list).toHaveLength(1);
    expect(list[0]?.userId).toBe(target.id);
  });

  it("is idempotent on (plan, user): re-adding updates the role, no duplicate", async () => {
    const planId = await makePlan();
    const target = makePerson("سارا", "sara2");
    await addCollaborator(planId, target.id, "co_host", HOST);
    await addCollaborator(planId, target.id, "assistant", HOST);
    const list = await listCollaborators(planId, { userId: HOST });
    expect(list).toHaveLength(1);
    expect(list[0]?.role).toBe("assistant");
  });

  it("changes a role", async () => {
    const planId = await makePlan();
    const target = makePerson("سارا", "sara3");
    await addCollaborator(planId, target.id, "co_host", HOST);
    const updated = await setCollaboratorRole(planId, target.id, "sponsor", HOST);
    expect(updated.role).toBe("sponsor");
  });

  it("removes a collaborator", async () => {
    const planId = await makePlan();
    const target = makePerson("سارا", "sara4");
    await addCollaborator(planId, target.id, "co_host", HOST);
    await removeCollaborator(planId, target.id, HOST);
    expect(await listCollaborators(planId, { userId: HOST })).toHaveLength(0);
  });

  it("rejects an invalid role", async () => {
    const planId = await makePlan();
    const target = makePerson("سارا", "sara5");
    await expect(
      // @ts-expect-error — deliberately invalid role
      addCollaborator(planId, target.id, "owner", HOST),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});

describe("searchPeople", () => {
  it("finds a real account by name and excludes the caller", async () => {
    const me = makePerson("من", "me");
    makePerson("رضا", "reza");
    const results = await searchPeople("رضا", { excludeUserIds: [me.id] });
    expect(results).toHaveLength(1);
    expect(results[0]?.handle).toBe("reza");
  });

  it("finds by handle", async () => {
    makePerson("نگار", "negar");
    const results = await searchPeople("negar");
    expect(results.some((r) => r.handle === "negar")).toBe(true);
  });

  it("returns nothing for a query shorter than 2 characters", async () => {
    makePerson("رضا", "reza2");
    expect(await searchPeople("ر")).toHaveLength(0);
  });

  it("excludes already-added collaborators", async () => {
    const planId = await makePlan();
    const target = makePerson("رضا", "reza3");
    await addCollaborator(planId, target.id, "co_host", HOST);
    const results = await searchPeople("رضا", { excludeUserIds: [target.id] });
    expect(results).toHaveLength(0);
  });

  // ST02 — per-field visibility is enforced server-side on search.
  it("does not match or return a name the owner set to private", async () => {
    const target = makePerson("رضا", "reza4");
    await updateMyVisibility(target.id, { name: "private" });
    const byName = await searchPeople("رضا");
    expect(byName.some((r) => r.userId === target.id)).toBe(false);
    // Still findable by the public handle, and the private name is redacted.
    const byHandle = await searchPeople("reza4");
    const hit = byHandle.find((r) => r.userId === target.id);
    expect(hit).toBeDefined();
    expect(hit?.displayName).toBeNull();
    expect(hit?.handle).toBe("reza4");
  });

  it("does not match or return a handle the owner set to private", async () => {
    const target = makePerson("نگار", "negar4");
    await updateMyVisibility(target.id, { handle: "private" });
    const byHandle = await searchPeople("negar4");
    expect(byHandle.some((r) => r.userId === target.id)).toBe(false);
    const byName = await searchPeople("نگار");
    const hit = byName.find((r) => r.userId === target.id);
    expect(hit).toBeDefined();
    expect(hit?.handle).toBeNull();
  });

  it("hides a user who set both name and handle to private", async () => {
    const target = makePerson("مهدی", "mahdi4");
    await updateMyVisibility(target.id, { name: "private", handle: "private" });
    expect((await searchPeople("مهدی")).some((r) => r.userId === target.id)).toBe(false);
    expect((await searchPeople("mahdi4")).some((r) => r.userId === target.id)).toBe(false);
  });

  it("redacts a private avatar on the collaborator card", async () => {
    const planId = await makePlan();
    const target = makePerson("سارا", "sara6");
    devUpsertProfile(target.id, { avatarUrl: "/brand/avatars/a.png" });
    await updateMyVisibility(target.id, { avatar: "private" });
    await addCollaborator(planId, target.id, "co_host", HOST);
    const list = await listCollaborators(planId, { userId: HOST });
    expect(list[0]?.avatarUrl).toBeNull();
    expect(list[0]?.displayName).toBe("سارا");
  });
});
