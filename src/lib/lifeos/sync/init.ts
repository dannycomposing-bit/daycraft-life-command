import { getDeviceId } from "./device-id";
import { bootstrapOutboxStorage } from "./outbox";
import { markSyncStorageReady } from "./status";

/**
 * Browser-only sync subsystem bootstrap (Phase 6.1).
 * Safe to call from initStore; no-ops during SSR.
 */
export async function initSyncFoundation() {
  if (typeof window === "undefined") return;
  getDeviceId();
  const { indexedDbReady } = await bootstrapOutboxStorage();
  markSyncStorageReady(indexedDbReady);
}