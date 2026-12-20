# Life OS Sync Foundation (Phase 6.1)

## Purpose

Prepares multi-device sync without implementing remote transport yet.

## Components

- **device-id.ts** — stable `localStorage` installation id
- **entity-meta.ts** — `createdAt` / `updatedAt` / `deletedAt` / `deviceId` helpers
- **active-entities.ts** — filters tombstoned rows for UI and analytics
- **outbox.ts** — in-memory pending queue + async IndexedDB flush (failed flushes re-queue the batch)
- **record-mutation.ts** — called from `actions.ts` after domain mutations
- **indexeddb-adapter.ts** — versioned schema (`life-os-sync` v1)

## Durability

| Layer | Survives reload | Survives tab close | Shared across tabs |
|-------|-----------------|--------------------|--------------------|
| Life OS document (`life-os:v3` localStorage) | Yes | Yes | Yes (via `storage` event) |
| Outbox (IndexedDB `life-os-sync`) | Yes | Yes | Yes |
| Outbox (memory adapter fallback) | **No** | **No** | **No** |
| Pending flush queue (`memoryQueue` in RAM) | **No** | Lost if tab killed before flush | Per-tab |

`clientSequence` is also mirrored to `life-os:sync-client-sequence` in localStorage to reduce cross-tab sequence collisions before IndexedDB meta catches up.

## Phase 6.2 checklist

1. Auth + user scope on outbox entries
2. Upload worker reading `readOutbox()`
3. Pull + merge using entity metadata (LWW or CRDT decision)
4. Clear outbox after ACK
5. Optional: move canonical snapshot to IndexedDB

## Phase 6.3

Conflict UI, multi-tab merge, sync status surface in Settings