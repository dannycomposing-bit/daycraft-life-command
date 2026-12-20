import type { OutboxEntry } from "./types";

export interface SyncMetaRecord {
  lastClientSequence: number;
}

export interface SyncStorageAdapter {
  readonly kind: "indexeddb" | "memory";
  open(): Promise<boolean>;
  putOutboxEntries(entries: OutboxEntry[]): Promise<void>;
  /** Atomically append outbox rows and advance lastClientSequence (Phase 6.2 ACK uses clearOutboxIds). */
  persistOutboxBatch(entries: OutboxEntry[], lastClientSequence: number): Promise<void>;
  listOutbox(): Promise<OutboxEntry[]>;
  clearOutboxIds(ids: string[]): Promise<void>;
  getMeta(): Promise<SyncMetaRecord>;
  setMeta(meta: SyncMetaRecord): Promise<void>;
}