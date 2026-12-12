import type { TicketStatus } from "@planchie/db";

/**
 * Ticket domain entity (CIMO phase 4) — personal admission to one occurrence.
 * Pure, framework/DB-independent. The credential (Ed25519-signed QR) is
 * validated in the adapter layer; here we encode only the lifecycle state.
 */

export interface TicketProps {
  id: string;
  occurrenceId: string | null;
  status: TicketStatus;
  expiresAt: Date | null;
}

export class Ticket {
  private constructor(private readonly props: TicketProps) {}

  static fromPersistence(props: TicketProps): Ticket {
    return new Ticket(props);
  }

  get id(): string {
    return this.props.id;
  }
  get occurrenceId(): string | null {
    return this.props.occurrenceId;
  }
  get status(): TicketStatus {
    return this.props.status;
  }
  get expiresAt(): Date | null {
    return this.props.expiresAt;
  }

  isCheckedIn(): boolean {
    return this.props.status === "checked_in";
  }
  isVoided(): boolean {
    return this.props.status === "voided";
  }
  isExpired(now: Date): boolean {
    return this.props.expiresAt !== null && this.props.expiresAt <= now;
  }

  toJSON(): TicketProps {
    return { ...this.props };
  }
}
