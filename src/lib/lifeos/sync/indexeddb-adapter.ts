import type { SyncStorageAdapter, SyncMetaRecord } from "./storage-adapter";
import {
  META_STORE,
  OUTBOX_STORE,
  SYNC_IDB_NAME,
  SYNC_IDB_VERSION,
  type OutboxEntry,
} from "./types";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("indexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(SYNC_IDB_NAME, SYNC_IDB_VERSION);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        const store = db.createObjectStore(OUTBOX_STORE, { keyPath: "id" });
        store.createIndex("by_sequence", "clientSequence", { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "id" });
      }
    };
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export function createIndexedDbSyncAdapter(): SyncStorageAdapter {
  let db: IDBDatabase | null = null;

  const ensure = async () => {
    if (!db) db = await openDb();
    return db;
  };

  return {
    kind: "indexeddb",
    async open() {
      try {
        await ensure();
        return true;
      } catch {
        db = null;
        return false;
      }
    },
    async putOutboxEntries(entries) {
      const database = await ensure();
      const tx = database.transaction(OUTBOX_STORE, "readwrite");
      const store = tx.objectStore(OUTBOX_STORE);
      for (const e of entries) store.put(e);
      await txDone(tx);
    },
    async persistOutboxBatch(entries, lastClientSequence) {
      const database = await ensure();
      const tx = database.transaction([OUTBOX_STORE, META_STORE], "readwrite");
      const outboxStore = tx.objectStore(OUTBOX_STORE);
      for (const e of entries) outboxStore.put(e);
      tx.objectStore(META_STORE).put({ id: "sync-meta", lastClientSequence });
      await txDone(tx);
    },
    async listOutbox() {
      const database = await ensure();
      const tx = database.transaction(OUTBOX_STORE, "readonly");
      const store = tx.objectStore(OUTBOX_STORE);
      const all = await new Promise<OutboxEntry[]>((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result as OutboxEntry[]);
        req.onerror = () => reject(req.error);
      });
      await txDone(tx);
      return all.sort((a, b) => a.clientSequence - b.clientSequence);
    },
    async clearOutboxIds(ids) {
      const database = await ensure();
      const tx = database.transaction(OUTBOX_STORE, "readwrite");
      const store = tx.objectStore(OUTBOX_STORE);
      for (const id of ids) store.delete(id);
      await txDone(tx);
    },
    async getMeta() {
      const database = await ensure();
      const tx = database.transaction(META_STORE, "readonly");
      const store = tx.objectStore(META_STORE);
      const row = await new Promise<SyncMetaRecord | undefined>((resolve, reject) => {
        const req = store.get("sync-meta");
        req.onsuccess = () => resolve(req.result as SyncMetaRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      await txDone(tx);
      return row ?? { lastClientSequence: 0 };
    },
    async setMeta(meta) {
      const database = await ensure();
      const tx = database.transaction(META_STORE, "readwrite");
      tx.objectStore(META_STORE).put({ id: "sync-meta", ...meta });
      await txDone(tx);
    },
  };
}