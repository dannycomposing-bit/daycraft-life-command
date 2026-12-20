import type { SyncEntityMeta } from "../types";

export function stampNewEntity(deviceId: string, now: number): SyncEntityMeta {
  return { createdAt: now, updatedAt: now, deletedAt: null, deviceId };
}

export function stampUpdated(existing: SyncEntityMeta, deviceId: string, now: number): SyncEntityMeta {
  return {
    ...existing,
    updatedAt: now,
    deviceId,
  };
}

export function stampTombstone(existing: SyncEntityMeta, deviceId: string, now: number): SyncEntityMeta {
  return {
    ...existing,
    deletedAt: now,
    updatedAt: now,
    deviceId,
  };
}

type PartialMeta = Partial<SyncEntityMeta> & { createdAt?: number };

/**
 * Fills missing sync fields during migration without overwriting known timestamps.
 */
export function inheritEntityMeta(existing: PartialMeta, migrationAt: number): SyncEntityMeta {
  const createdAt = existing.createdAt ?? migrationAt;
  const updatedAt = existing.updatedAt ?? createdAt;
  return {
    createdAt,
    updatedAt,
    deletedAt: existing.deletedAt ?? null,
    deviceId: existing.deviceId ?? null,
  };
}

export function hasCompleteSyncMeta(e: PartialMeta): e is SyncEntityMeta {
  return (
    typeof e.createdAt === "number" &&
    typeof e.updatedAt === "number" &&
    (e.deletedAt === null || typeof e.deletedAt === "number") &&
    (e.deviceId === null || typeof e.deviceId === "string")
  );
}