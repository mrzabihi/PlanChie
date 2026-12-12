import type { DisclosureField, DisclosureRevealRule } from "@planchie/db";

/**
 * DisclosurePolicy domain entity (CIMO phase 3) — scheduled info-hiding.
 * Maps each field → reveal rule. Pure, framework/DB-independent.
 * Default rule is "immediate" (a policy only restricts what it names — the
 * mysterious card shows title/cover/date as a teaser but hides exact_address).
 */

export interface DisclosurePolicyProps {
  id: string;
  name: string | null;
  rules: Partial<Record<DisclosureField, DisclosureRevealRule>>;
  beforeStartDeltaHours: number;
}

export class DisclosurePolicy {
  private constructor(private readonly props: DisclosurePolicyProps) {}

  static fromPersistence(props: DisclosurePolicyProps): DisclosurePolicy {
    return new DisclosurePolicy(props);
  }

  get id(): string {
    return this.props.id;
  }
  get name(): string | null {
    return this.props.name;
  }
  get rules(): Partial<Record<DisclosureField, DisclosureRevealRule>> {
    return { ...this.props.rules };
  }
  get beforeStartDeltaHours(): number {
    return this.props.beforeStartDeltaHours;
  }

  /** The effective rule for a field; unspecified fields default to immediate. */
  resolveRule(field: DisclosureField): DisclosureRevealRule {
    return this.props.rules[field] ?? "immediate";
  }

  toJSON(): DisclosurePolicyProps {
    return {
      id: this.props.id,
      name: this.props.name,
      rules: { ...this.props.rules },
      beforeStartDeltaHours: this.props.beforeStartDeltaHours,
    };
  }
}
