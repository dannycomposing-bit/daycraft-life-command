import type { Habit, Note, PipelineCard, Project, Task } from "../types";
import { getDeviceId } from "./device-id";
import { enqueueOutbox } from "./outbox";
import { CLIENT_SEQUENCE_STORAGE_KEY } from "./types";
import type { OutboxEntry, SyncEntityKind, SyncOperation } from "./types";

const opUid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `op-${Date.now().toString(36)}`;

let clientSequence = 0;

export function resetClientSequenceForTests(n = 0) {
  clientSequence = n;
}

export function nextClientSequence(): number {
  loadClientSequenceFromMeta(0);
  clientSequence += 1;
  persistClientSequenceFloor(clientSequence);
  return clientSequence;
}

function readStoredSequenceFloor(): number {
  if (typeof window === "undefined") return 0;
  try {
    const n = Number(localStorage.getItem(CLIENT_SEQUENCE_STORAGE_KEY) ?? "0");
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function persistClientSequenceFloor(n: number) {
  if (typeof window === "undefined") return;
  try {
    const prev = readStoredSequenceFloor();
    if (n > prev) localStorage.setItem(CLIENT_SEQUENCE_STORAGE_KEY, String(n));
  } catch {
    // ignore quota
  }
}

export function loadClientSequenceFromMeta(last: number) {
  const floor = Math.max(last, readStoredSequenceFloor());
  if (floor > clientSequence) clientSequence = floor;
}

export function syncClientSequenceFromStorageEvent() {
  loadClientSequenceFromMeta(0);
}

type EntityPayload = Task | Habit | Project | PipelineCard | Note;

function buildIdempotencyKey(kind: SyncEntityKind, entityId: string, operation: SyncOperation, updatedAt: number) {
  return `${kind}:${entityId}:${operation}:${updatedAt}`;
}

/** Record a sync outbox event (synchronous enqueue; no await). */
export function recordSyncMutation(
  entityKind: SyncEntityKind,
  operation: SyncOperation,
  entity: EntityPayload,
) {
  if (typeof window === "undefined") return;
  const deviceId = getDeviceId();
  const recordedAt = Date.now();
  loadClientSequenceFromMeta(0);
  const sequence = nextClientSequence();
  persistClientSequenceFloor(sequence);
  const entry: OutboxEntry = {
    id: opUid(),
    idempotencyKey: buildIdempotencyKey(entityKind, entity.id, operation, entity.updatedAt),
    entityKind,
    entityId: entity.id,
    operation,
    deviceId,
    clientSequence: sequence,
    recordedAt,
    payload:
      operation === "delete"
        ? { id: entity.id, deletedAt: entity.deletedAt, updatedAt: entity.updatedAt }
        : entity,
  };
  enqueueOutbox(entry);
}

export function recordSyncMutationIfChanged(
  entityKind: SyncEntityKind,
  operation: SyncOperation,
  entity: EntityPayload,
  opts?: { skip?: boolean },
) {
  if (opts?.skip) return;
  recordSyncMutation(entityKind, operation, entity);
}