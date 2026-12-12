import { describe, it, expect } from "vitest";
import { normalizeHandle } from "./normalize-handle";
import { Channel } from "./channel.entity";
import { createChannel, decideJoin, canManageMembers } from "./channel.domain";

describe("normalizeHandle", () => {
  it("strips @, lowercases latin, collapses spaces", () => {
    expect(normalizeHandle("  @Ali-Reza  ")).toBe("ali-reza");
    expect(normalizeHandle("Hello World")).toBe("hello-world");
  });

  it("normalizes Arabic to Persian (kaf/yeh/teh-marbuta)", () => {
    // Arabic ك and ي normalize to Persian ک and ی
    expect(normalizeHandle("كانال-رفقا")).toBe(normalizeHandle("کانال-رفقا"));
    expect(normalizeHandle("كرة")).toBe("کره");
  });

  it("removes ZWNJ (half-space) so variants collide", () => {
    expect(normalizeHandle("پلن\u200cچیه")).toBe(normalizeHandle("پلن‌چیه"));
  });

  it("rejects too-short and empty", () => {
    expect(normalizeHandle("ab")).toBeNull();
    expect(normalizeHandle("@@@")).toBeNull();
    expect(normalizeHandle("   ")).toBeNull();
  });

  it("keeps valid persian/latin slugs", () => {
    expect(normalizeHandle("کانال-رفقای-پنجشنبه")).toBe("کانال-رفقای-پنجشنبه");
    expect(normalizeHandle("book_club")).toBe("book_club");
  });
});

describe("createChannel", () => {
  it("returns normalized handle and defaults", () => {
    const r = createChannel({ handle: "@کانال-رفقا", name: "  کانال رفقای پنجشنبه  " });
    expect(r).toMatchObject({ ok: true, handle: "کانال-رفقا", name: "کانال رفقای پنجشنبه", visibility: "public", joinPolicy: "open" });
  });

  it("rejects invalid handle", () => {
    expect(createChannel({ handle: "ab", name: "x" })).toMatchObject({ ok: false, code: "INVALID_HANDLE" });
  });

  it("rejects invalid name", () => {
    expect(createChannel({ handle: "good-handle", name: "x" })).toMatchObject({ ok: false, code: "INVALID_NAME" });
  });

  it("rejects unknown visibility/policy", () => {
    expect(createChannel({ handle: "good-handle", name: "ok name", visibility: "ghost" })).toMatchObject({ ok: false, code: "INVALID_VISIBILITY" });
    expect(createChannel({ handle: "good-handle", name: "ok name", joinPolicy: "magic" })).toMatchObject({ ok: false, code: "INVALID_JOIN_POLICY" });
  });
});

describe("Channel access", () => {
  const c = Channel.fromPersistence({
    id: "c1",
    ownerId: "u1",
    handle: "rfq",
    name: "رفقا",
    visibility: "private",
    joinPolicy: "approval",
  });

  it("members/owners see private; anonymous does not", () => {
    expect(c.canViewBy("member")).toBe(true);
    expect(c.canViewBy("owner")).toBe(true);
    expect(c.canViewBy("none")).toBe(false);
  });

  it("anonymous sees public only", () => {
    const pub = Channel.fromPersistence({ id: "c2", ownerId: "u1", handle: "pub", name: "pub", visibility: "public", joinPolicy: "open" });
    expect(pub.canViewBy("none")).toBe(true);
  });

  it("secret is only via view key (role-based view blocked)", () => {
    const secret = Channel.fromPersistence({ id: "c3", ownerId: "u1", handle: "sec", name: "sec", visibility: "secret", joinPolicy: "invite_only" });
    expect(secret.isSecret()).toBe(true);
    expect(secret.canViewBy("none")).toBe(false);
  });
});

describe("decideJoin", () => {
  it("open → direct", () => {
    const c = Channel.fromPersistence({ id: "c1", ownerId: "u1", handle: "o", name: "o", visibility: "public", joinPolicy: "open" });
    expect(decideJoin(c, "none")).toEqual({ kind: "direct" });
  });
  it("approval → request", () => {
    const c = Channel.fromPersistence({ id: "c1", ownerId: "u1", handle: "a", name: "a", visibility: "public", joinPolicy: "approval" });
    expect(decideJoin(c, "none")).toEqual({ kind: "request" });
  });
  it("invite_only → invite_required", () => {
    const c = Channel.fromPersistence({ id: "c1", ownerId: "u1", handle: "i", name: "i", visibility: "public", joinPolicy: "invite_only" });
    expect(decideJoin(c, "none")).toEqual({ kind: "invite_required" });
  });
  it("banned / already member short-circuit", () => {
    const c = Channel.fromPersistence({ id: "c1", ownerId: "u1", handle: "o", name: "o", visibility: "public", joinPolicy: "open" });
    expect(decideJoin(c, "banned")).toEqual({ kind: "banned" });
    expect(decideJoin(c, "active")).toEqual({ kind: "already_member" });
  });
});

describe("canManageMembers", () => {
  it("owner/admin manage, member/none do not", () => {
    expect(canManageMembers("owner")).toBe(true);
    expect(canManageMembers("admin")).toBe(true);
    expect(canManageMembers("member")).toBe(false);
    expect(canManageMembers("none")).toBe(false);
  });
});
