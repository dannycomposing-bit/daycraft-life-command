import { POMODORO_SECONDS, toDateKey } from "./logic";
import type { LifeState } from "./types";

/** Fresh workspace — no demo tasks or sample projects. */
export function createEmptyState(now: Date): LifeState {
  const today = toDateKey(now);
  return {
    version: 1,
    tasks: [],
    habits: [],
    projects: [],
    cards: [],
    notes: [],
    focusByDate: { [today]: "" },
    reviews: {},
    pomodoro: { mode: "focus", endsAt: null, remaining: POMODORO_SECONDS.focus },
    pomodorosByDate: {},
    sidebarCollapsed: false,
  };
}