/**
 * ViewKey domain entity (CIMO phase 3) — the "mysterious invitation card"
 * access code. Only its hash + salt persist; the 6-digit code never does.
 * Pure, framework/DB-independent.
 */

export interface ViewKeyProps {
  id: string;
  planId: string;
  keyHash: string;
  salt: string;
  maxUses: number | null;
  usesCount: number;
  expiresAt: Date | null;
  revokedAt: Date | null;
}

export class ViewKey {
  private constructor(private readonly props: ViewKeyProps) {}

  static fromPersistence(props: ViewKeyProps): ViewKey {
    return new ViewKey(props);
  }

  get id(): string {
    return this.props.id;
  }
  get planId(): string {
    return this.props.planId;
  }
  get maxUses(): number | null {
    return this.props.maxUses;
  }
  get usesCount(): number {
    return this.props.usesCount;
  }
  get expiresAt(): Date | null {
    return this.props.expiresAt;
  }

  isRevoked(): boolean {
    return this.props.revokedAt !== null;
  }

  isExpired(now: Date): boolean {
    return this.props.expiresAt !== null && this.props.expiresAt <= now;
  }

  /** Remaining uses, or null when unlimited. */
  remainingUses(): number | null {
    if (this.props.maxUses === null) return null;
    return Math.max(0, this.props.maxUses - this.props.usesCount);
  }

  /** Can this key still be consumed right now? */
  canConsume(now: Date): boolean {
    if (this.isRevoked()) return false;
    if (this.isExpired(now)) return false;
    if (this.props.maxUses === null) return true;
    return this.props.usesCount < this.props.maxUses;
  }

  toJSON(): ViewKeyProps {
    return { ...this.props };
  }
}
