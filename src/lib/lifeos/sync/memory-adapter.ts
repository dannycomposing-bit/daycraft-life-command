import type { SyncStorageAdapter, SyncMetaRecord } from "./storage-adapter";
import type { OutboxEntry } from "./types";

/**
 * In-process outbox storage for SSR and when IndexedDB is unavailable.
 * NOT durable across reloads or tabs — treat flush success as best-effort only.
 */
export function createMemorySyncAdapter(): SyncStorageAdapter {
  const outbox = new Map<string, OutboxEntry>();
  let meta: SyncMetaRecord = { lastClientSequence: 0 };

  return {
    kind: "memory",
    async open() {
      return true;
    },
    async putOutboxEntries(entries) {
      for (const e of entries) outbox.set(e.id, e);
    },
    async persistOutboxBatch(entries, lastClientSequence) {
      for (const e of entries) outbox.set(e.id, e);
      meta = { lastClientSequence };
    },
    async listOutbox() {
      return [...outbox.values()].sort((a, b) => a.clientSequence - b.clientSequence);
    },
    async clearOutboxIds(ids) {
      for (const id of ids) outbox.delete(id);
    },
    async getMeta() {
      return meta;
    },
    async setMeta(next) {
      meta = next;
    },
  };
}