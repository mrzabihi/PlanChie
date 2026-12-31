/**
 * In-memory Channel store for LOCAL DEVELOPMENT when no database is available.
 * Mirrors the plan/passport dev stores: ONLY active when `isDevNoDbMode()`.
 * Lives on `globalThis` so it survives hot reloads.
 */
import { isDevNoDbMode } from "../dev-mode";
import type { ChannelJoinPolicy, ChannelVisibility } from "@planchie/db";
import type { ArtChoice } from "../artwork/types";

export interface DevChannel {
  id: string;
  ownerId: string;
  handle: string;
  name: string;
  description: string | null;
  visibility: ChannelVisibility;
  joinPolicy: ChannelJoinPolicy;
  artChoice: ArtChoice | null;
  /** Stable fixture key when this channel was imported from a sample fixture. */
  sourceKey?: string | null;
  createdAt: number;
  deletedAt: number | null;
  /** Optimistic-concurrency version (directive §6): bumped on every mutation. */
  version: number;
  /** Admin who last edited this row (provenance, directive §5). */
  adminEditedAt: number | null;
}

interface ChannelDevStore {
  channels: Map<string, DevChannel>;
}

const globalForChannel = globalThis as unknown as {
  __planchieChannelDevStore?: ChannelDevStore;
};

function store(): ChannelDevStore {
  if (!globalForChannel.__planchieChannelDevStore) {
    globalForChannel.__planchieChannelDevStore = { channels: new Map() };
  }
  return globalForChannel.__planchieChannelDevStore;
}

export function isChannelDevMode(): boolean {
  return isDevNoDbMode();
}

function devId(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;
}

export function devCreateChannel(
  input: Omit<DevChannel, "id" | "createdAt" | "deletedAt" | "version" | "adminEditedAt">,
): DevChannel {
  const channel: DevChannel = {
    ...input,
    sourceKey: input.sourceKey ?? null,
    id: devId("devchannel"),
    createdAt: Date.now(),
    deletedAt: null,
    version: 1,
    adminEditedAt: null,
  };
  store().channels.set(channel.id, channel);
  return channel;
}

/** Patchable fields for an admin edit (directive §5). */
export type DevChannelPatch = Partial<
  Pick<
    DevChannel,
    "name" | "handle" | "description" | "visibility" | "joinPolicy" | "artChoice" | "ownerId"
  >
>;

/** Admin edit: applies the patch and bumps the optimistic-concurrency version. */
export function devUpdateChannel(id: string, patch: DevChannelPatch): DevChannel | undefined {
  const c = store().channels.get(id);
  if (!c || c.deletedAt) return undefined;
  const next: DevChannel = {
    ...c,
    ...patch,
    version: c.version + 1,
    adminEditedAt: Date.now(),
  };
  store().channels.set(id, next);
  return next;
}

/** Soft delete: keeps the row for restore, hides it from every live listing. */
export function devSoftDeleteChannel(id: string): DevChannel | undefined {
  const c = store().channels.get(id);
  if (!c || c.deletedAt) return undefined;
  const next: DevChannel = { ...c, deletedAt: Date.now(), version: c.version + 1 };
  store().channels.set(id, next);
  return next;
}

/** Restore a soft-deleted channel. Does NOT restore any publication state. */
export function devRestoreChannel(id: string): DevChannel | undefined {
  const c = store().channels.get(id);
  if (!c || !c.deletedAt) return undefined;
  const next: DevChannel = { ...c, deletedAt: null, version: c.version + 1 };
  store().channels.set(id, next);
  return next;
}

/** Admin trash: soft-deleted channels, newest deletion first. */
export function devListDeletedChannels(): DevChannel[] {
  return [...store().channels.values()]
    .filter((c) => c.deletedAt !== null)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

/** Lookup including soft-deleted rows (admin detail / restore). */
export function devGetChannelIncludingDeleted(id: string): DevChannel | undefined {
  return store().channels.get(id);
}

export function devGetChannel(id: string): DevChannel | undefined {
  const c = store().channels.get(id);
  return c && !c.deletedAt ? c : undefined;
}

/** Case-insensitive handle lookup (handles are already normalized). */
export function devGetChannelByHandle(handle: string): DevChannel | undefined {
  for (const c of store().channels.values()) {
    if (!c.deletedAt && c.handle === handle) return c;
  }
  return undefined;
}

export function devListChannelsByOwner(ownerId: string): DevChannel[] {
  return [...store().channels.values()].filter((c) => !c.deletedAt && c.ownerId === ownerId);
}

export function devListChannels(): DevChannel[] {
  return [...store().channels.values()].filter((c) => !c.deletedAt);
}

/** Test-only: permanently remove one channel row (fixture reset only). */
export function devRemoveChannel(id: string): boolean {
  return store().channels.delete(id);
}

/** Test-only: clear the in-memory store so cases don't leak into each other. */
export function devResetChannels(): void {
  store().channels.clear();
}
