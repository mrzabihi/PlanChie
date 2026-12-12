import type { OccurrenceStatus } from "@planchie/db";

/**
 * Occurrence domain entity (CIMO phase 2) — a scheduled, concrete instance of
 * a Plan. A Plan is the reusable template; the Occurrence carries the schedule
 * and capacity that change per instance. Pure, framework/DB-independent
 * (ADR-0005: domain has zero external deps — only types).
 */

export interface OccurrenceProps {
  id: string;
  planId: string;
  status: OccurrenceStatus;
  timezone: string;
  startsAt: Date | null;
  endsAt: Date | null;
  capacity: number | null;
  seatsTaken: number;
}

export class Occurrence {
  private constructor(private readonly props: OccurrenceProps) {}

  static fromPersistence(props: OccurrenceProps): Occurrence {
    return new Occurrence(props);
  }

  get id(): string {
    return this.props.id;
  }
  get planId(): string {
    return this.props.planId;
  }
  get status(): OccurrenceStatus {
    return this.props.status;
  }
  get startsAt(): Date | null {
    return this.props.startsAt;
  }
  get endsAt(): Date | null {
    return this.props.endsAt;
  }
  get capacity(): number | null {
    return this.props.capacity;
  }
  get seatsTaken(): number {
    return this.props.seatsTaken;
  }

  /** No seat left (only meaningful when a capacity is set). */
  isFull(): boolean {
    return this.props.capacity !== null && this.props.seatsTaken >= this.props.capacity;
  }

  /** Remaining seats, or null when unlimited (no capacity set). */
  remainingSeats(): number | null {
    if (this.props.capacity === null) return null;
    return Math.max(0, this.props.capacity - this.props.seatsTaken);
  }

  /** Live right now: started, and either no end or not yet ended. */
  isLive(now: Date): boolean {
    if (!this.props.startsAt) return false;
    if (this.props.startsAt > now) return false;
    if (this.props.endsAt && this.props.endsAt <= now) return false;
    return true;
  }

  /** The instance has already ended. */
  hasEnded(now: Date): boolean {
    return this.props.endsAt !== null && this.props.endsAt <= now;
  }

  /** A terminal state that forbids joining, regardless of seats/time. */
  isClosed(): boolean {
    return this.props.status === "cancelled" || this.props.status === "completed";
  }

  toJSON(): OccurrenceProps {
    return { ...this.props };
  }
}
