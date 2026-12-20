import { DEFAULT_USER_CATEGORIES } from "./default-categories";
import { POMODORO_SECONDS, toDateKey } from "./logic";
import type { LifeState } from "./types";

/** Fresh personal workspace — no demo data. */
export function createEmptyState(now: Date): LifeState {
  const today = toDateKey(now);
  return {
    version: 3,
    syncFoundation: { migratedAt: null, preMigrationBackupKey: null },
    workspaceMode: "own",
    categories: DEFAULT_USER_CATEGORIES.map((c) => ({ ...c })),
    schedulePrefs: { focusStartHour: 6, focusEndHour: 23 },
    tasks: [],
    habits: [],
    projects: [],
    cards: [],
    notes: [],
    focusByDate: { [today]: "" },
    reviews: {},
    weeklyReports: {},
    pomodoro: { mode: "focus", endsAt: null, remaining: POMODORO_SECONDS.focus },
    pomodorosByDate: {},
    sidebarCollapsed: false,
    onboardingCompleted: false,
  };
}