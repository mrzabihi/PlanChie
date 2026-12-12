import { Channel, type ChannelViewerRole } from "./channel.entity";
import { normalizeHandle } from "./normalize-handle";
import type { ChannelJoinPolicy, ChannelVisibility } from "@planchie/db";

/**
 * Channel domain decisions (CIMO phase 1) — pure, testable, no framework/DB.
 * The usecase layer (DB writes) wraps these; here we only encode the rules.
 */

const VISIBILITIES: ChannelVisibility[] = ["public", "private", "secret"];
const JOIN_POLICIES: ChannelJoinPolicy[] = ["open", "approval", "invite_only"];

export type CreateChannelError = "INVALID_HANDLE" | "INVALID_NAME" | "INVALID_VISIBILITY" | "INVALID_JOIN_POLICY";

export type CreateChannelResult =
  | { ok: true; handle: string; name: string; visibility: ChannelVisibility; joinPolicy: ChannelJoinPolicy }
  | { ok: false; code: CreateChannelError; message_fa: string };

export function createChannel(input: {
  handle: string;
  name: string;
  visibility?: string;
  joinPolicy?: string;
}): CreateChannelResult {
  const handle = normalizeHandle(input.handle);
  if (!handle) {
    return { ok: false, code: "INVALID_HANDLE", message_fa: "نشانی (@) معتبر نیست؛ ۳ تا ۳۰ نویسهٔ مجاز." };
  }

  const name = (input.name ?? "").trim();
  if (name.length < 2 || name.length > 80) {
    return { ok: false, code: "INVALID_NAME", message_fa: "نام کانال باید بین ۲ تا ۸۰ نویسه باشد." };
  }

  const visibility = (input.visibility ?? "public") as ChannelVisibility;
  if (!VISIBILITIES.includes(visibility)) {
    return { ok: false, code: "INVALID_VISIBILITY", message_fa: "سطح دید کانال نامعتبر است." };
  }

  const joinPolicy = (input.joinPolicy ?? "open") as ChannelJoinPolicy;
  if (!JOIN_POLICIES.includes(joinPolicy)) {
    return { ok: false, code: "INVALID_JOIN_POLICY", message_fa: "سیاست عضویت نامعتبر است." };
  }

  return { ok: true, handle, name, visibility, joinPolicy };
}

export type JoinDecision =
  | { kind: "direct" }
  | { kind: "request" }
  | { kind: "invite_required" }
  | { kind: "already_member" }
  | { kind: "banned" };

export type MemberStatus = "active" | "invited" | "banned" | "left" | "none";

/**
 * Decide what happens when `viewer` (holding `memberStatus` toward the channel)
 * asks to join. Banned and already-active short-circuit; otherwise the channel's
 * joinPolicy drives direct-join vs request vs invite.
 */
export function decideJoin(channel: Channel, memberStatus: MemberStatus): JoinDecision {
  if (memberStatus === "banned") return { kind: "banned" };
  if (memberStatus === "active" || memberStatus === "invited") return { kind: "already_member" };

  switch (channel.joinMode()) {
    case "direct":
      return { kind: "direct" };
    case "request":
      return { kind: "request" };
    case "invite":
      return { kind: "invite_required" };
  }
}

/** Whether a viewer role may manage members (owner/admin). */
export function canManageMembers(role: ChannelViewerRole): boolean {
  return role === "owner" || role === "admin";
}
