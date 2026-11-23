import { useEffect, useSyncExternalStore } from "react";
import { createSeed } from "./seed";
import type { LifeState } from "./types";

const STORAGE_KEY = "life-os:v1";

let state: LifeState | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (!state) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked — keep working in memory.
  }
}

function readStored(): LifeState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LifeState>;
    if (parsed.version !== 1) return null;
    return { ...createSeed(new Date()), ...parsed } as LifeState;
  } catch {
    return null;
  }
}

export function initStore() {
  if (state || typeof window === "undefined") return;
  state = readStored() ?? createSeed(new Date());
  persist();
  emit();
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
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

export function resetToSample() {
  state = createSeed(new Date());
  persist();
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Null on the server and during the first client render; loads localStorage after hydration. */
export function useLifeOrNull(): LifeState | null {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
  useEffect(() => initStore(), []);
  return s;
}

/** Use inside pages rendered behind the shell's hydration gate. */
export function useLife(): LifeState {
  const s = useLifeOrNull();
  if (!s) throw new Error("Life OS store not loaded yet");
  return s;
}
