import type { GeoErrorCode, GeoService } from "./providers";

/**
 * Cost governance: daily request budgets per cost class, usage counters, and a
 * per-provider/service circuit breaker. Pure (no env, no fetch) — the web layer
 * reads env and owns the singleton on `globalThis`.
 */

export type CostClass = "cheap" | "standard" | "expensive";

export const SERVICE_COST_CLASS: Record<GeoService, CostClass> = {
  search: "cheap",
  geocoding: "cheap",
  region: "cheap",
  routing: "standard",
};

export interface BudgetConfig {
  cheap: number;
  standard: number;
  expensive: number;
}

export const DEFAULT_BUDGETS: BudgetConfig = {
  cheap: 500,
  standard: 200,
  expensive: 50,
};

export interface ServiceUsage {
  calls: number;
  successes: number;
  failures: number;
  cacheHits: number;
  cacheMisses: number;
  budgetRejected: number;
  circuitRejected: number;
  lastCallAt: number | null;
}

export interface CircuitState {
  failures: number;
  openUntil: number | null;
}

export interface GovernanceSnapshot {
  day: string;
  budgets: BudgetConfig;
  used: Record<CostClass, number>;
  usage: Record<GeoService, ServiceUsage>;
  circuits: Record<string, CircuitState>;
}

export interface GovernanceOptions {
  budgets?: Partial<BudgetConfig>;
  failureThreshold?: number;
  cooldownMs?: number;
  now?: () => number;
}

function emptyUsage(): ServiceUsage {
  return {
    calls: 0,
    successes: 0,
    failures: 0,
    cacheHits: 0,
    cacheMisses: 0,
    budgetRejected: 0,
    circuitRejected: 0,
    lastCallAt: null,
  };
}

function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export interface Governance {
  /** Returns null when allowed, or the rejection code. */
  checkBudget(service: GeoService): "BUDGET_EXCEEDED" | null;
  /** Returns null when the circuit is closed, or the rejection code. */
  checkCircuit(providerId: string, service: GeoService): "CIRCUIT_OPEN" | null;
  recordCacheHit(service: GeoService): void;
  recordCacheMiss(service: GeoService): void;
  recordBudgetRejected(service: GeoService): void;
  recordCircuitRejected(service: GeoService): void;
  recordSuccess(providerId: string, service: GeoService): void;
  recordFailure(providerId: string, service: GeoService, code: GeoErrorCode): void;
  snapshot(): GovernanceSnapshot;
  resetUsage(): void;
}

export function createGovernance(opts: GovernanceOptions = {}): Governance {
  const now = opts.now ?? (() => Date.now());
  const budgets: BudgetConfig = { ...DEFAULT_BUDGETS, ...opts.budgets };
  const failureThreshold = opts.failureThreshold ?? 5;
  const cooldownMs = opts.cooldownMs ?? 60_000;

  let currentDay = dayKey(now());
  let used: Record<CostClass, number> = { cheap: 0, standard: 0, expensive: 0 };
  let usage: Record<GeoService, ServiceUsage> = {
    search: emptyUsage(),
    geocoding: emptyUsage(),
    routing: emptyUsage(),
    region: emptyUsage(),
  };
  const circuits = new Map<string, CircuitState>();

  function rollDay(): void {
    const d = dayKey(now());
    if (d !== currentDay) {
      currentDay = d;
      used = { cheap: 0, standard: 0, expensive: 0 };
    }
  }

  function circuitKey(providerId: string, service: GeoService): string {
    return `${providerId}:${service}`;
  }

  return {
    checkBudget(service) {
      rollDay();
      const cls = SERVICE_COST_CLASS[service];
      if (used[cls] >= budgets[cls]) return "BUDGET_EXCEEDED";
      return null;
    },
    checkCircuit(providerId, service) {
      const c = circuits.get(circuitKey(providerId, service));
      if (!c || c.openUntil === null) return null;
      if (now() < c.openUntil) return "CIRCUIT_OPEN";
      // Cooldown elapsed — half-open: allow a probe.
      c.openUntil = null;
      return null;
    },
    recordCacheHit(service) {
      usage[service].cacheHits += 1;
    },
    recordCacheMiss(service) {
      usage[service].cacheMisses += 1;
    },
    recordBudgetRejected(service) {
      usage[service].budgetRejected += 1;
    },
    recordCircuitRejected(service) {
      usage[service].circuitRejected += 1;
    },
    recordSuccess(providerId, service) {
      rollDay();
      const cls = SERVICE_COST_CLASS[service];
      used[cls] += 1;
      const u = usage[service];
      u.calls += 1;
      u.successes += 1;
      u.lastCallAt = now();
      const key = circuitKey(providerId, service);
      const c = circuits.get(key);
      if (c) {
        c.failures = 0;
        c.openUntil = null;
      }
    },
    recordFailure(providerId, service, code) {
      rollDay();
      const cls = SERVICE_COST_CLASS[service];
      used[cls] += 1;
      const u = usage[service];
      u.calls += 1;
      u.failures += 1;
      u.lastCallAt = now();
      // Only retryable failures trip the breaker.
      const retryable =
        code === "TIMEOUT" ||
        code === "UPSTREAM_ERROR" ||
        code === "RATE_LIMITED" ||
        code === "LIMIT_EXCEEDED";
      if (!retryable) return;
      const key = circuitKey(providerId, service);
      const c = circuits.get(key) ?? { failures: 0, openUntil: null };
      c.failures += 1;
      if (c.failures >= failureThreshold) {
        c.openUntil = now() + cooldownMs;
      }
      circuits.set(key, c);
    },
    snapshot() {
      rollDay();
      const circuitsOut: Record<string, CircuitState> = {};
      for (const [k, v] of circuits) circuitsOut[k] = { ...v };
      return {
        day: currentDay,
        budgets: { ...budgets },
        used: { ...used },
        usage: {
          search: { ...usage.search },
          geocoding: { ...usage.geocoding },
          routing: { ...usage.routing },
          region: { ...usage.region },
        },
        circuits: circuitsOut,
      };
    },
    resetUsage() {
      used = { cheap: 0, standard: 0, expensive: 0 };
      usage = {
        search: emptyUsage(),
        geocoding: emptyUsage(),
        routing: emptyUsage(),
        region: emptyUsage(),
      };
      circuits.clear();
    },
  };
}

const globalGov = globalThis as unknown as { __planchieGeoGovernance?: Governance };

/** Process-wide governance singleton (dev-no-DB). */
export function getGeoGovernance(): Governance {
  if (!globalGov.__planchieGeoGovernance) {
    globalGov.__planchieGeoGovernance = createGovernance();
  }
  return globalGov.__planchieGeoGovernance;
}

/** Test helper: drop the singleton so each test starts clean. */
export function resetGeoGovernance(): void {
  delete globalGov.__planchieGeoGovernance;
}
