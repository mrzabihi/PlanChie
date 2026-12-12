import { randomBytes } from "node:crypto";

/**
 * Invite entity (JTBD J2 — «دعوت‌نامه») — the mysterious invitation card.
 *
 * The invite carries an un-guessable id (the only thing exposed in the URL) and
 * optionally a password. When locked, nothing about the plan leaks until the
 * password is verified server-side and a scoped AccessGrant is issued.
 *
 * Pure and framework/DB-independent, like the other domain entities. Timestamps
 * are epoch milliseconds (the dev-store convention) so the entity stays serializable.
 */

export type InviteStatus = "active" | "cancelled";

export interface InviteProps {
  id: string;
  planId: string;
  /**
   * The real plan title — PRIVATE, revealed only after a valid unlock. Never
   * present in the locked shell. (Separate from `teaser`, which is the safe
   * generic headline a locked shell may show.)
   */
  title: string;
  /**
   * Safe headline for the locked shell. Defaults to «یه دعوت منتظرته». Must
   * never carry a plan title, cover, time, location, or any other private
   * detail (non-negotiable #7 + JTBD §9: no CSS blur over real content).
   */
  teaser: string;
  /** Argon2id/scrypt hash of the invite password; null = publicly open invite. */
  passwordHash: string | null;
  /** Cover image — public only AFTER unlock. Null = branded placeholder. */
  coverUrl: string | null;
  /** Private plan details revealed only after unlock. */
  startAt: number | null;
  endAt: number | null;
  locationSummary: string | null;
  status: InviteStatus;
  expiresAt: number | null;
  maxUses: number | null;
  usesCount: number;
  createdBy: string;
  createdAt: number;
}

export class Invite {
  private constructor(private readonly props: InviteProps) {}

  static fromPersistence(props: InviteProps): Invite {
    return new Invite(props);
  }

  get id(): string {
    return this.props.id;
  }
  get planId(): string {
    return this.props.planId;
  }
  get title(): string {
    return this.props.title;
  }
  get teaser(): string {
    return this.props.teaser;
  }
  get passwordHash(): string | null {
    return this.props.passwordHash;
  }
  get status(): InviteStatus {
    return this.props.status;
  }

  isLocked(): boolean {
    return this.props.passwordHash !== null;
  }

  isCancelled(): boolean {
    return this.props.status === "cancelled";
  }

  isExpired(now: number): boolean {
    return this.props.expiresAt !== null && this.props.expiresAt <= now;
  }

  /** Whether all uses have been consumed (maxUses reached). */
  isExhausted(): boolean {
    return this.props.maxUses !== null && this.props.usesCount >= this.props.maxUses;
  }

  /** Whether full details may be revealed right now. */
  canReveal(now: number): boolean {
    return !this.isCancelled() && !this.isExpired(now) && !this.isExhausted();
  }

  toJSON(): InviteProps {
    return { ...this.props };
  }
}

/** 16 random bytes → 22-char URL-safe token (~128 bits, un-guessable). */
export function newInviteId(): string {
  return randomBytes(16).toString("base64url");
}
