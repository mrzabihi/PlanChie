import type { OrderStatus } from "@planchie/db";

/**
 * Order domain entity (CIMO phase 5) — an occurrence-scoped purchase intent
 * with a server-side seat hold. Pure, framework/DB-independent.
 */

export interface OrderProps {
  id: string;
  occurrenceId: string | null;
  status: OrderStatus;
  amount: number;
  holdExpiresAt: Date | null;
}

export class Order {
  private constructor(private readonly props: OrderProps) {}

  static fromPersistence(props: OrderProps): Order {
    return new Order(props);
  }

  get id(): string {
    return this.props.id;
  }
  get occurrenceId(): string | null {
    return this.props.occurrenceId;
  }
  get status(): OrderStatus {
    return this.props.status;
  }
  get amount(): number {
    return this.props.amount;
  }
  get holdExpiresAt(): Date | null {
    return this.props.holdExpiresAt;
  }

  isHoldExpired(now: Date): boolean {
    return this.props.holdExpiresAt !== null && this.props.holdExpiresAt <= now;
  }

  toJSON(): OrderProps {
    return { ...this.props };
  }
}
