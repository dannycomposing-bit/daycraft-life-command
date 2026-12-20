import { DEFAULT_USER_CATEGORIES, migrateLegacyCategoryId } from "./default-categories";
import { POMODORO_SECONDS } from "./logic";
import { hasCompleteSyncMeta, inheritEntityMeta } from "./sync/entity-meta";
import { V2_PRE_MIGRATION_BACKUP_KEY } from "./sync/types";
import type {
  Habit,
  LifeState,
  LifeStateV1,
  LifeStateV2,
  LifeStateV3,
  Note,
  PipelineCard,
  Project,
  SyncEntityMeta,
  Task,
  TaskV1,
  WeeklyReport,
} from "./types";

export function isLifeStateV1(v: unknown): v is LifeStateV1 {
  return !!v && typeof v === "object" && (v as LifeStateV1).version === 1;
}

export function isLifeStateV2(v: unknown): v is LifeStateV2 {
  return !!v && typeof v === "object" && (v as LifeStateV2).version === 2;
}

export function isLifeStateV3(v: unknown): v is LifeStateV3 {
  return !!v && typeof v === "object" && (v as LifeStateV3).version === 3;
}

function withEntityMeta<T extends Record<string, unknown>>(row: T, migrationAt: number): T & SyncEntityMeta {
  if (hasCompleteSyncMeta(row as Partial<SyncEntityMeta>)) return row as T & SyncEntityMeta;
  return { ...row, ...inheritEntityMeta(row as Partial<SyncEntityMeta>, migrationAt) };
}

/** Idempotent: fills missing sync metadata only. */
export function finalizeLifeStateV3(state: LifeStateV3, migrationAt = Date.now()): LifeStateV3 {
  return {
    ...state,
    version: 3,
    tasks: state.tasks.map((t) => withEntityMeta(t, migrationAt)),
    habits: state.habits.map((h) => withEntityMeta(h, migrationAt)),
    projects: state.projects.map((p) => withEntityMeta(p, migrationAt)),
    cards: state.cards.map((c) => withEntityMeta(c, migrationAt)),
    notes: state.notes.map((n) => withEntityMeta(n, migrationAt)),
    syncFoundation: state.syncFoundation ?? { migratedAt: null, preMigrationBackupKey: null },
  };
}

export function migrateV2ToV3(v2: LifeStateV2, opts?: { migrationAt?: number; backupKey?: string | null }): LifeStateV3 {
  const migrationAt = opts?.migrationAt ?? Date.now();
  const base: LifeStateV3 = {
    ...v2,
    version: 3,
    tasks: v2.tasks.map((t) => withEntityMeta(t, migrationAt)),
    habits: v2.habits.map((h) => withEntityMeta(h, migrationAt)),
    projects: v2.projects.map((p) => withEntityMeta(p, migrationAt)),
    cards: v2.cards.map((c) => withEntityMeta(c, migrationAt)),
    notes: v2.notes.map((n) => withEntityMeta(n, migrationAt)),
    syncFoundation: {
      migratedAt: migrationAt,
      preMigrationBackupKey: opts?.backupKey ?? V2_PRE_MIGRATION_BACKUP_KEY,
    },
  };
  return finalizeLifeStateV3(base, migrationAt);
}

/** Normalize any supported export/import or stored payload to LifeState v3. */
export function normalizeToLifeStateV3(raw: unknown): LifeState {
  if (isLifeStateV3(raw)) return finalizeLifeStateV3(raw);
  if (isLifeStateV2(raw)) return migrateV2ToV3(raw);
  if (isLifeStateV1(raw)) return migrateV2ToV3(migrateV1ToV2(raw));
  throw new Error("Invalid Life OS state.");
}

function taskFromV1(t: TaskV1, migrationAt: number): Task {
  return {
    id: t.id,
    date: t.date,
    startMinute: Math.min(23, Math.max(0, t.hour)) * 60,
    duration: t.duration,
    categoryId: migrateLegacyCategoryId(t.category),
    title: t.title,
    done: t.done,
    priority: "medium",
    recurrence: "none",
    ...inheritEntityMeta({}, migrationAt),
  };
}

export function migrateV1ToV2(v1: LifeStateV1): LifeStateV2 {
  const migrationAt = Date.now();
  return {
    version: 2,
    workspaceMode: "own",
    categories: DEFAULT_USER_CATEGORIES.map((c) => ({ ...c })),
    schedulePrefs: { focusStartHour: 6, focusEndHour: 23 },
    tasks: v1.tasks.map((t) => taskFromV1(t, migrationAt)),
    habits: v1.habits.map((h) => ({ ...h, ...inheritEntityMeta(h, migrationAt) })),
    projects: v1.projects.map((p) => ({
      ...p,
      categoryId: migrateLegacyCategoryId(p.category),
      ...inheritEntityMeta(p, migrationAt),
    })),
    cards: v1.cards.map((c) => ({ ...c, ...inheritEntityMeta(c, migrationAt) })),
    notes: v1.notes.map((n) => ({ ...n, kind: "raw" as const, ...inheritEntityMeta(n, migrationAt) })),
    focusByDate: v1.focusByDate,
    reviews: v1.reviews,
    weeklyReports: {},
    pomodoro: v1.pomodoro ?? { mode: "focus", endsAt: null, remaining: POMODORO_SECONDS.focus },
    pomodorosByDate: v1.pomodorosByDate ?? {},
    sidebarCollapsed: v1.sidebarCollapsed ?? false,
    onboardingCompleted: true,
  };
}

export function emptyWeeklyReport(weekKey: string, generatedAt: number): WeeklyReport {
  return {
    weekKey,
    generatedAt,
    overview: "",
    accomplishments: "",
    incomplete: "",
    patterns: "",
    categoryDistribution: "",
    habits: "",
    projects: "",
    risks: "",
    nextWeek: "",
    sourceStats: null,
  };
}