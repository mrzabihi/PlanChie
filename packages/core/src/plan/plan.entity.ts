import type {
  DeliveryMode,
  HostModel,
  JoinPolicy,
  PlanStatus,
  PriceModel,
  Visibility,
} from "@planchie/db";

/**
 * Plan domain entity — invariants live here, independent of framework/DB.
 * ADR-0005: domain has zero external dependencies (only types).
 */

export interface PlanProps {
  id: string;
  hostId: string;
  title: string;
  description: string | null;
  world: string | null;
  tags: string[];
  deliveryMode: DeliveryMode;
  visibility: Visibility;
  priceModel: PriceModel;
  joinPolicy: JoinPolicy;
  hostModel: HostModel;
  status: PlanStatus;
  capacity: number | null;
  seatsTaken: number;
  timezone: string;
  startsAt: Date | null;
  endsAt: Date | null;
  showParticipants: boolean;
}

export class Plan {
  private constructor(private readonly props: PlanProps) {}

  static fromPersistence(props: PlanProps): Plan {
    return new Plan(props);
  }

  get id(): string {
    return this.props.id;
  }
  get hostId(): string {
    return this.props.hostId;
  }
  get status(): PlanStatus {
    return this.props.status;
  }
  get visibility(): Visibility {
    return this.props.visibility;
  }
  get capacity(): number | null {
    return this.props.capacity;
  }
  get seatsTaken(): number {
    return this.props.seatsTaken;
  }

  /** I1: a plan is full only when capacity is set and seats are exhausted. */
  isFull(): boolean {
    return this.props.capacity !== null && this.props.seatsTaken >= this.props.capacity;
  }

  /** Unlimited plans can never be full (D5). */
  isUnlimited(): boolean {
    return this.props.capacity === null;
  }

  /** Only published public plans appear in discovery. */
  isDiscoverable(): boolean {
    return this.props.visibility === "public" && this.props.status === "published";
  }

  /** D11: only public plans require editorial review before publish. */
  canPublishDirectly(): boolean {
    return this.props.visibility !== "public";
  }

  toJSON(): PlanProps {
    return { ...this.props };
  }
}
