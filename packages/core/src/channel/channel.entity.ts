import type { ChannelJoinPolicy, ChannelMemberRole, ChannelVisibility } from "@planchie/db";

/**
 * Channel domain entity (CIMO phase 1) — access & membership logic,
 * independent of framework/DB (ADR-0005: domain has zero external deps).
 */

export interface ChannelProps {
  id: string;
  ownerId: string;
  handle: string;
  name: string;
  visibility: ChannelVisibility;
  joinPolicy: ChannelJoinPolicy;
}

/** The role a viewer holds toward a channel, if any. */
export type ChannelViewerRole = "owner" | "admin" | "member" | "none";

export class Channel {
  private constructor(private readonly props: ChannelProps) {}

  static fromPersistence(props: ChannelProps): Channel {
    return new Channel(props);
  }

  get id(): string {
    return this.props.id;
  }
  get ownerId(): string {
    return this.props.ownerId;
  }
  get handle(): string {
    return this.props.handle;
  }
  get visibility(): ChannelVisibility {
    return this.props.visibility;
  }
  get joinPolicy(): ChannelJoinPolicy {
    return this.props.joinPolicy;
  }

  /** A secret channel is only reachable via an explicit view key. */
  isSecret(): boolean {
    return this.props.visibility === "secret";
  }

  /**
   * Whether `viewer` may see this channel (without a view key).
   * owner/admin/member can always see; anonymous can only see public.
   */
  canViewBy(role: ChannelViewerRole): boolean {
    if (role === "owner" || role === "admin" || role === "member") return true;
    return this.props.visibility === "public";
  }

  /** Joining: open = direct, approval/invite_only = request/approve path. */
  joinMode(): "direct" | "request" | "invite" {
    if (this.props.joinPolicy === "open") return "direct";
    if (this.props.joinPolicy === "approval") return "request";
    return "invite";
  }

  /** owner/admin manage members. */
  canManage(role: ChannelMemberRole | "none"): boolean {
    return role === "owner" || role === "admin";
  }

  toJSON(): ChannelProps {
    return { ...this.props };
  }
}
