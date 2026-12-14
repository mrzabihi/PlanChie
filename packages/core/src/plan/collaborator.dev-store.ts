/**
 * In-memory Plan-collaborator store for LOCAL DEVELOPMENT (no database).
 *
 * Mirrors the plan dev-store security model: only active in an explicit,
 * non-production dev session (`isDevNoDbMode()`), lives on `globalThis`,
 * discarded on exit. Holds no PII beyond the user id.
 */
import { isDevNoDbMode } from "../dev-mode";

export interface DevCollaborator {
  id: string;
  planId: string;
  userId: string;
  role: "co_host" | "assistant" | "sponsor";
  status: "invited" | "accepted" | "declined" | "removed";
  addedBy: string;
  createdAt: number;
  updatedAt: number;
}

const globalForCollab = globalThis as unknown as {
  __planchieDevCollaboratorStore?: Map<string, DevCollaborator>;
};

function store(): Map<string, DevCollaborator> {
  if (!globalForCollab.__planchieDevCollaboratorStore) {
    globalForCollab.__planchieDevCollaboratorStore = new Map();
  }
  return globalForCollab.__planchieDevCollaboratorStore;
}

export function isDevCollaboratorMode(): boolean {
  return isDevNoDbMode();
}

function devId(): string {
  return `devcollab_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function devListCollaborators(planId: string): DevCollaborator[] {
  return [...store().values()]
    .filter((c) => c.planId === planId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function devFindCollaborator(planId: string, userId: string): DevCollaborator | null {
  for (const c of store().values()) {
    if (c.planId === planId && c.userId === userId) return c;
  }
  return null;
}

export function devAddCollaborator(input: {
  planId: string;
  userId: string;
  role: DevCollaborator["role"];
  addedBy: string;
}): DevCollaborator {
  const now = Date.now();
  const row: DevCollaborator = {
    id: devId(),
    planId: input.planId,
    userId: input.userId,
    role: input.role,
    status: "invited",
    addedBy: input.addedBy,
    createdAt: now,
    updatedAt: now,
  };
  store().set(row.id, row);
  return row;
}

export function devUpdateCollaborator(
  planId: string,
  userId: string,
  patch: Partial<Pick<DevCollaborator, "role" | "status">>,
): DevCollaborator | null {
  const existing = devFindCollaborator(planId, userId);
  if (!existing) return null;
  const next: DevCollaborator = { ...existing, ...patch, updatedAt: Date.now() };
  store().set(next.id, next);
  return next;
}

export function devRemoveCollaborator(planId: string, userId: string): boolean {
  const existing = devFindCollaborator(planId, userId);
  if (!existing) return false;
  store().delete(existing.id);
  return true;
}

export function devResetCollaboratorStore(): void {
  store().clear();
}
