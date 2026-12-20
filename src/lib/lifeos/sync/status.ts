import { getDeviceId } from "./device-id";
import { flushOutbox, pendingOutboxCount, readOutbox } from "./outbox";
import type { SyncRuntimeStatus } from "./types";

let lastFlushAt: number | null = null;
let lastFlushError: string | null = null;
let indexedDbReady = false;

export function markSyncStorageReady(ready: boolean) {
  indexedDbReady = ready;
}

export function noteFlushResult(result: { ok: boolean; error?: string }) {
  if (result.ok) {
    lastFlushAt = Date.now();
    lastFlushError = null;
  } else {
    lastFlushError = result.error ?? "flush failed";
  }
}

export function getSyncStatus(): SyncRuntimeStatus {
  return {
    connectivity: "local-only",
    pendingOutboxCount: pendingOutboxCount(),
    lastFlushAt,
    lastFlushError,
    indexedDbReady,
    deviceId: typeof window === "undefined" ? null : getDeviceId(),
  };
}

export async function refreshSyncStatus(): Promise<SyncRuntimeStatus> {
  const flush = await flushOutbox();
  noteFlushResult(flush);
  await readOutbox();
  return getSyncStatus();
}