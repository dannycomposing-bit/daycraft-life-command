import { useEffect, useSyncExternalStore } from "react";
import { createEmptyState } from "./empty";
import { createSeed } from "./seed";
import type { LifeState } from "./types";

const STORAGE_KEY = "life-os:v1";

export function exportLifeState(): LifeState | null {
  return state ? structuredClone(state) : null;
}

export function replaceLifeState(next: unknown) {
  if (!isLifeState(next)) throw new Error("Invalid Life OS backup (expected version 1).");
  state = normalizeLifeState(next);
  persist();
  emit();
}

function normalizeLifeState(s: LifeState): LifeState {
  return {
    ...createEmptyState(new Date()),
    ...s,
    version: 1,
    pomodoro: s.pomodoro ?? { mode: "focus", endsAt: null, remaining: 25 * 60 },
  };
}

export function isLifeState(v: unknown): v is LifeState {
  return !!v && typeof v === "object" && (v as LifeState).version === 1;
}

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
    return normalizeLifeState(parsed as LifeState);
  } catch {
    return null;
  }
}

export function initStore() {
  if (state || typeof window === "undefined") return;
  state = readStored() ?? createEmptyState(new Date());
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

export function resetToEmpty() {
  state = createEmptyState(new Date());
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
