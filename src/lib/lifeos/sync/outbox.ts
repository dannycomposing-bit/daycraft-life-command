import { createIndexedDbSyncAdapter } from "./indexeddb-adapter";
import { createMemorySyncAdapter } from "./memory-adapter";
import { loadClientSequenceFromMeta, persistClientSequenceFloor } from "./record-mutation";
import type { SyncStorageAdapter } from "./storage-adapter";
import { noteFlushResult } from "./status";
import type { OutboxEntry } from "./types";

let adapter: SyncStorageAdapter = createMemorySyncAdapter();
let adapterReady = false;
/** When false, `ensureAdapter` uses the injected adapter (tests) instead of probing IndexedDB. */
let probeIndexedDbOnOpen = true;
/** In-flight mutations not yet committed to the storage adapter (survives until flush succeeds). */
const memoryQueue: OutboxEntry[] = [];
let flushScheduled = false;

export function setSyncStorageAdapterForTests(next: SyncStorageAdapter | null) {
  adapter = next ?? createMemorySyncAdapter();
  adapterReady = false;
  probeIndexedDbOnOpen = next === null;
  memoryQueue.length = 0;
}

export function isUsingMemorySyncAdapter(): boolean {
  return adapter.kind === "memory";
}

async function ensureAdapter(): Promise<SyncStorageAdapter> {
  if (adapterReady) return adapter;
  if (probeIndexedDbOnOpen && typeof indexedDB !== "undefined") {
    const idb = createIndexedDbSyncAdapter();
    const ok = await idb.open();
    adapter = ok ? idb : createMemorySyncAdapter();
  }
  await adapter.open();
  adapterReady = true;
  return adapter;
}

/** Synchronous enqueue — persisted asynchronously. */
export function enqueueOutbox(entry: OutboxEntry) {
  memoryQueue.push(entry);
  scheduleFlush();
}

function scheduleFlush() {
  if (flushScheduled || typeof window === "undefined") return;
  flushScheduled = true;
  queueMicrotask(() => {
    flushScheduled = false;
    void flushOutbox();
  });
}

export async function flushOutbox(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (memoryQueue.length === 0) return { ok: true };
  const batch = memoryQueue.splice(0, memoryQueue.length);
  try {
    const store = await ensureAdapter();
    const meta = await store.getMeta();
    const maxSeq = Math.max(meta.lastClientSequence, ...batch.map((b) => b.clientSequence));
    await store.persistOutboxBatch(batch, maxSeq);
    loadClientSequenceFromMeta(maxSeq);
    persistClientSequenceFloor(maxSeq);
    const result = { ok: true as const };
    noteFlushResult(result);
    return result;
  } catch (e) {
    memoryQueue.unshift(...batch);
    const result = { ok: false as const, error: e instanceof Error ? e.message : "Outbox flush failed" };
    noteFlushResult(result);
    return result;
  }
}

/** Merges durable store + pending queue; pending wins on same operation id. */
export async function readOutbox(): Promise<OutboxEntry[]> {
  const store = await ensureAdapter();
  const persisted = await store.listOutbox();
  const pending = [...memoryQueue].sort((a, b) => a.clientSequence - b.clientSequence);
  const byId = new Map<string, OutboxEntry>();
  for (const e of persisted) byId.set(e.id, e);
  for (const e of pending) byId.set(e.id, e);
  return [...byId.values()].sort((a, b) => a.clientSequence - b.clientSequence);
}

export function pendingOutboxCount(): number {
  return memoryQueue.length;
}

/**
 * Browser bootstrap: open storage, merge client sequence, flush pending queue.
 * Call once from initStore; safe to await after early mutations (queue is retained).
 */
export async function bootstrapOutboxStorage(): Promise<{
  indexedDbReady: boolean;
  lastClientSequence: number;
}> {
  if (typeof window === "undefined") {
    return { indexedDbReady: false, lastClientSequence: 0 };
  }
  const store = await ensureAdapter();
  const meta = await store.getMeta();
  loadClientSequenceFromMeta(meta.lastClientSequence);
  persistClientSequenceFloor(meta.lastClientSequence);
  await flushOutbox();
  const after = await store.getMeta();
  return {
    indexedDbReady: store.kind === "indexeddb",
    lastClientSequence: after.lastClientSequence,
  };
}

/** @deprecated use bootstrapOutboxStorage */
export async function initOutboxStorage(): Promise<boolean> {
  const r = await bootstrapOutboxStorage();
  return r.indexedDbReady;
}