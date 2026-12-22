import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan } from "./create-draft.usecase";
import { updateDraftPlan } from "./update-draft.usecase";
import { publishPlan } from "./publish-plan.usecase";
import { cancelPlan } from "./cancel-plan.usecase";
import { archivePlan } from "./archive-plan.usecase";
import { reviewPlan } from "./review-plan.usecase";
import {
  addCollaborator,
  listCollaborators,
  removeCollaborator,
  setCollaboratorRole,
} from "./collaborator.usecase";
import { devResetCollaboratorStore, devListCollaborators } from "./collaborator.dev-store";
import { devCreatePlan, devGetPlan, devResetPlanStore } from "./dev-store";
import { devCreateUser, devResetUserStore, devSetUserHandle } from "../auth/dev-store";
import { devResetProfileStore, devUpsertProfile } from "../profile/dev-store";
import {
  createDiscountCode,
  disableDiscountCode,
  listDiscountCodesForPlan,
} from "../discount/discount.usecase";
import { devListDiscountCodesForPlan, devResetDiscounts } from "../discount/dev-store";
import {
  createSplitBill,
  deleteSplitBill,
  listSplitBillsForPlan,
  updateSplitBill,
} from "../split/split.usecase";
import { devListSplitBillsForPlan, devResetSplitStore } from "../split/dev-store";
import { can, effectivePermissions } from "../admin/permissions";

/**
 * SE01 — «دسترسی افقی و عمودی کنترل شود».
 *
 * Given a plain member, a plan host and a limited admin exist, when I tamper
 * with the object id, the role and forbidden fields in a test request, then
 * the unauthorized response and change are rejected and no data change in the
 * store is proven.
 *
 * Horizontal: a foreign user cannot read or mutate another host's plan,
 * collaborators, discount codes or split bills (IDOR).
 * Vertical: a plain user cannot review; a scoped curator cannot review outside
 * their world; a limited admin role lacks write permissions.
 * Mass assignment: forbidden fields in a create/update payload are stripped.
 */

const HOST = "00000000-0000-4000-8000-0000000000e1";
const OTHER = "00000000-0000-4000-8000-0000000000e2";
const CURATOR = "00000000-0000-4000-8000-0000000000e4";
const ADMIN = "00000000-0000-4000-8000-0000000000e5";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetUserStore();
  devResetProfileStore();
  devResetPlanStore();
  devResetCollaboratorStore();
  devResetDiscounts();
  devResetSplitStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

function makePerson(name: string, handle: string) {
  const u = devCreateUser({ identifierHash: `hash_${handle}`, isEmail: false, displayName: name });
  devSetUserHandle(u.id, handle);
  devUpsertProfile(u.id, { firstNameFa: name });
  return u;
}

async function makePlan(hostId = HOST, extra: Record<string, unknown> = {}) {
  const { id } = await createDraftPlan(
    { title: "پلن امنیتی", deliveryMode: "onsite", ...extra },
    { userId: hostId },
  );
  return id;
}

function seedPlan(hostId: string, status: string, world: string | null = null) {
  return devCreatePlan({
    hostId,
    title: "پلن بررسی",
    description: null,
    world,
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    scope: "group",
    status,
    capacity: null,
  }).id;
}

describe("SE01 — horizontal access control (foreign object id)", () => {
  it("a foreign user cannot list a plan's collaborators (FORBIDDEN)", async () => {
    const planId = await makePlan();
    const target = makePerson("هدف", "target");
    await addCollaborator(planId, target.id, "co_host", HOST);

    await expect(listCollaborators(planId, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    // The host still sees the row; the foreign read changed nothing.
    expect(await listCollaborators(planId, { userId: HOST })).toHaveLength(1);
    expect(devListCollaborators(planId)).toHaveLength(1);
  });

  it("an admin may list a plan's collaborators", async () => {
    const planId = await makePlan();
    const target = makePerson("هدف", "target");
    await addCollaborator(planId, target.id, "co_host", HOST);
    expect(await listCollaborators(planId, { userId: ADMIN, role: "admin" })).toHaveLength(1);
  });

  it("a foreign user cannot add, change or remove a collaborator", async () => {
    const planId = await makePlan();
    const target = makePerson("هدف", "target");
    await addCollaborator(planId, target.id, "co_host", HOST);

    await expect(addCollaborator(planId, OTHER, "assistant", OTHER)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(setCollaboratorRole(planId, target.id, "sponsor", OTHER)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(removeCollaborator(planId, target.id, OTHER)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // No change: still exactly one row, still co_host.
    const rows = devListCollaborators(planId);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.role).toBe("co_host");
  });

  it("a foreign user cannot update another host's draft plan", async () => {
    const planId = await makePlan();
    await expect(
      updateDraftPlan(planId, { title: "عنوان دزدیده‌شده" }, { userId: OTHER }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(devGetPlan(planId)?.title).toBe("پلن امنیتی");
  });

  it("a foreign user cannot publish, cancel or archive another host's plan", async () => {
    const draftId = await makePlan();
    await expect(publishPlan(draftId, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(devGetPlan(draftId)?.status).toBe("draft");

    const liveId = seedPlan(HOST, "published");
    await expect(cancelPlan(liveId, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(archivePlan(liveId, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(devGetPlan(liveId)?.status).toBe("published");
  });

  it("a foreign user cannot list, create or disable discount codes", async () => {
    const planId = await makePlan();
    const created = await createDiscountCode(
      { userId: HOST },
      { planId, code: "half50", kind: "percent", value: 50 },
    );

    await expect(listDiscountCodesForPlan({ userId: OTHER }, planId)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      createDiscountCode(
        { userId: OTHER },
        { planId, code: "evil10", kind: "percent", value: 10 },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(disableDiscountCode({ userId: OTHER }, created.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // No change: one code, still active, no foreign code inserted.
    const codes = devListDiscountCodesForPlan(planId);
    expect(codes).toHaveLength(1);
    expect(codes[0]?.code).toBe("HALF50");
    expect(codes[0]?.status).toBe("active");
  });

  it("a foreign user cannot list, create, edit or delete split bills", async () => {
    const planId = await makePlan();
    const bill = await createSplitBill(
      { userId: HOST },
      planId,
      { payerId: HOST, total: 1000, shares: [{ userId: HOST, amount: 1000 }] },
    );

    await expect(listSplitBillsForPlan({ userId: OTHER }, planId)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      createSplitBill(
        { userId: OTHER },
        planId,
        { payerId: OTHER, total: 500, shares: [{ userId: OTHER, amount: 500 }] },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      updateSplitBill(
        { userId: OTHER },
        bill.id,
        { payerId: OTHER, total: 500, shares: [{ userId: OTHER, amount: 500 }] },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(deleteSplitBill({ userId: OTHER }, bill.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // No change: one bill, total still 1000.
    const bills = devListSplitBillsForPlan(planId);
    expect(bills).toHaveLength(1);
    expect(bills[0]?.total).toBe(1000);
  });
});

describe("SE01 — vertical access control (role tampering)", () => {
  it("a plain user cannot review a plan", async () => {
    const planId = seedPlan(HOST, "pending_review", "book");
    await expect(
      reviewPlan(planId, "approve", undefined, { userId: OTHER, role: "user" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(devGetPlan(planId)?.status).toBe("pending_review");
  });

  it("a scoped curator cannot review outside their world", async () => {
    const planId = seedPlan(HOST, "pending_review", "book");
    await expect(
      reviewPlan(planId, "approve", undefined, {
        userId: CURATOR,
        role: "curator",
        reviewWorlds: ["sport"],
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(devGetPlan(planId)?.status).toBe("pending_review");
  });

  it("an unscoped curator reviews nothing (fail closed)", async () => {
    const planId = seedPlan(HOST, "pending_review", "book");
    await expect(
      reviewPlan(planId, "approve", undefined, {
        userId: CURATOR,
        role: "curator",
        reviewWorlds: null,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(devGetPlan(planId)?.status).toBe("pending_review");
  });

  it("a limited admin role lacks write permissions", () => {
    expect(can("viewer", "admin.user.suspend")).toBe(false);
    expect(can("viewer", "admin.plan.moderate")).toBe(false);
    expect(can("support_agent", "admin.plan.moderate")).toBe(false);
    expect(can("support_agent", "admin.user.suspend")).toBe(false);
    expect(can("content_editor", "admin.content.write")).toBe(true);
    expect(can("super_admin", "admin.user.suspend")).toBe(true);
  });

  it("a per-admin override grants only the named permission", () => {
    const perms = effectivePermissions(["viewer"], [
      { permissionKey: "admin.content.write", granted: true },
    ]);
    expect(perms.has("admin.content.write")).toBe(true);
    expect(perms.has("admin.content.publish")).toBe(false);
    expect(perms.has("admin.user.suspend")).toBe(false);
  });
});

describe("SE01 — forbidden fields are stripped (mass assignment)", () => {
  it("createDraftPlan ignores hostId and status in the payload", async () => {
    const { id } = await createDraftPlan(
      {
        title: "پلن جعل",
        hostId: OTHER,
        status: "published",
        seatsTaken: 99,
        publishedAt: "2026-01-01T00:00:00.000Z",
      },
      { userId: HOST },
    );
    const plan = devGetPlan(id);
    expect(plan?.hostId).toBe(HOST);
    expect(plan?.status).toBe("draft");
    expect(plan?.seatsTaken).toBe(0);
    expect(plan?.publishedAt).toBeNull();
  });

  it("updateDraftPlan ignores hostId, status, seatsTaken and publishedAt", async () => {
    const planId = await makePlan();
    await updateDraftPlan(
      planId,
      {
        title: "عنوان تازه",
        hostId: OTHER,
        status: "published",
        seatsTaken: 42,
        publishedAt: "2026-01-01T00:00:00.000Z",
      },
      { userId: HOST },
    );
    const plan = devGetPlan(planId);
    expect(plan?.title).toBe("عنوان تازه");
    expect(plan?.hostId).toBe(HOST);
    expect(plan?.status).toBe("draft");
    expect(plan?.seatsTaken).toBe(0);
    expect(plan?.publishedAt).toBeNull();
  });

  it("addCollaborator rejects an unknown role", async () => {
    const planId = await makePlan();
    const target = makePerson("هدف", "target");
    await expect(
      addCollaborator(planId, target.id, "owner" as never, HOST),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    expect(devListCollaborators(planId)).toHaveLength(0);
  });

  it("createDiscountCode rejects an out-of-range percent", async () => {
    const planId = await makePlan();
    await expect(
      createDiscountCode(
        { userId: HOST },
        { planId, code: "bad99", kind: "percent", value: 150 },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    expect(devListDiscountCodesForPlan(planId)).toHaveLength(0);
  });

  it("a host cannot publish a paid plan through a status field", async () => {
    const planId = await makePlan(HOST, { priceModel: "paid", capacity: 10 });
    await expect(
      updateDraftPlan(planId, { status: "published" }, { userId: HOST }),
    ).resolves.toEqual({ id: planId });
    expect(devGetPlan(planId)?.status).toBe("draft");
  });
});
