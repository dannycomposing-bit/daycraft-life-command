import { useEffect, useSyncExternalStore } from "react";
import { createEmptyState } from "./empty";
import { createDemoSeed } from "./demo-seed";
import {
  isLifeStateV1,
  isLifeStateV2,
  isLifeStateV3,
  migrateV2ToV3,
  normalizeToLifeStateV3,
} from "./migrate";
import { initSyncFoundation } from "./sync/init";
import { syncClientSequenceFromStorageEvent } from "./sync/record-mutation";
import { CLIENT_SEQUENCE_STORAGE_KEY, V2_PRE_MIGRATION_BACKUP_KEY } from "./sync/types";
import type { LifeState, LifeStateV2 } from "./types";

const STORAGE_KEY_V3 = "life-os:v3";
const STORAGE_KEY_V2 = "life-os:v2";
const STORAGE_KEY_V1 = "life-os:v1";

export function exportLifeState(): LifeState | null {
  return state ? structuredClone(state) : null;
}

export function replaceLifeState(next: unknown) {
  state = normalizeToLifeStateV3(next);
  persist();
  emit();
}

export function isLifeState(v: unknown): v is LifeState | LifeStateV2 {
  return isLifeStateV3(v) || isLifeStateV2(v) || isLifeStateV1(v);
}

function writeV2BackupIfAbsent(v2: LifeStateV2): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem(V2_PRE_MIGRATION_BACKUP_KEY)) return true;
    localStorage.setItem(V2_PRE_MIGRATION_BACKUP_KEY, JSON.stringify(v2));
    return true;
  } catch {
    return false;
  }
}

function migrateStoredV2(v2: LifeStateV2): LifeState {
  writeV2BackupIfAbsent(v2);
  return migrateV2ToV3(v2, { backupKey: V2_PRE_MIGRATION_BACKUP_KEY });
}

let state: LifeState | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (!state) return;
  try {
    localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(state));
  } catch {
    // Storage full or blocked — keep working in memory.
  }
}

function readStored(): LifeState | null {
  try {
    const v3 = localStorage.getItem(STORAGE_KEY_V3);
    if (v3) {
      const parsed = JSON.parse(v3) as unknown;
      if (isLifeStateV3(parsed)) return normalizeToLifeStateV3(parsed);
    }
    const v2raw = localStorage.getItem(STORAGE_KEY_V2);
    if (v2raw) {
      const parsed = JSON.parse(v2raw) as unknown;
      if (isLifeStateV2(parsed)) return migrateStoredV2(parsed);
    }
    const v1raw = localStorage.getItem(STORAGE_KEY_V1);
    if (v1raw) {
      const parsed = JSON.parse(v1raw) as unknown;
      return normalizeToLifeStateV3(parsed);
    }
  } catch {
    return null;
  }
  return null;
}

let syncInitStarted = false;

export function initStore() {
  if (state || typeof window === "undefined") return;
  state = readStored() ?? createEmptyState(new Date());
  persist();
  emit();
  if (!syncInitStarted) {
    syncInitStarted = true;
    void initSyncFoundation();
  }
  window.addEventListener("storage", (e) => {
    if (e.key === CLIENT_SEQUENCE_STORAGE_KEY) {
      syncClientSequenceFromStorageEvent();
      return;
    }
    if (e.key !== STORAGE_KEY_V3 && e.key !== STORAGE_KEY_V2 && e.key !== STORAGE_KEY_V1) return;
    const next = readStored();
    if (next) {
      state = next;
      emit();
    }
  });
}

export function setState(updater: (s: LifeState) => LifeState) {
  if (!state) return;
  state = updater(state);
  persist();
  emit();
}

export function getState() {
  return state;
}

export function resetToDemo() {
  state = createDemoSeed(new Date());
  persist();
  emit();
}

/** @deprecated alias */
export function resetToSample() {
  resetToDemo();
}

export function resetToEmpty() {
  state = createEmptyState(new Date());
  persist();
  emit();
}

export function exitDemoMode() {
  resetToEmpty();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLifeOrNull(): LifeState | null {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
  useEffect(() => initStore(), []);
  return s;
}

export function useLife(): LifeState {
  const s = useLifeOrNull();
  if (!s) throw new Error("Life OS store not loaded yet");
  return s;
}