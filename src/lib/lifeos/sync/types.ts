import type { SyncTimestamp } from "../types";

export type SyncEntityKind = "task" | "habit" | "project" | "card" | "note";

export type SyncOperation = "create" | "update" | "delete";

/** Durable outbox row — flushed to IndexedDB (Phase 6.2 will upload). */
export interface OutboxEntry {
  /** Unique operation id (UUID). */
  id: string;
  /** Dedupes retries of the same logical mutation. */
  idempotencyKey: string;
  entityKind: SyncEntityKind;
  entityId: string;
  operation: SyncOperation;
  deviceId: string;
  clientSequence: number;
  recordedAt: SyncTimestamp;
  /** Snapshot after mutation (create/update) or minimal payload for delete. */
  payload: unknown;
}

export type SyncConnectivity = "local-only";

export interface SyncRuntimeStatus {
  connectivity: SyncConnectivity;
  pendingOutboxCount: number;
  lastFlushAt: SyncTimestamp | null;
  lastFlushError: string | null;
  indexedDbReady: boolean;
  deviceId: string | null;
}

export const SYNC_IDB_NAME = "life-os-sync";
export const SYNC_IDB_VERSION = 1;
export const OUTBOX_STORE = "outbox";
export const META_STORE = "meta";

export const DEVICE_ID_STORAGE_KEY = "life-os:device-id";
/** Cross-tab floor for monotonic clientSequence when IndexedDB meta lags another tab. */
export const CLIENT_SEQUENCE_STORAGE_KEY = "life-os:sync-client-sequence";
export const V2_PRE_MIGRATION_BACKUP_KEY = "life-os:v2-pre-sync-backup";