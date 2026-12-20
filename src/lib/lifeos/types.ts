/** @deprecated legacy ids — migrated to categoryId strings on v2 */
export type CategoryId = "content" | "dev" | "skill" | "health";

export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskRecurrence = "none" | "daily" | "weekly";

export type CategoryIconKey =
  | "user"
  | "briefcase"
  | "music"
  | "book"
  | "heart"
  | "folder"
  | "clipboard"
  | "users"
  | "wallet"
  | "tag";

export interface UserCategory {
  id: string;
  name: string;
  color: string;
  icon: CategoryIconKey;
  builtIn?: boolean;
}

export interface SchedulePrefs {
  /** Default visible window on timeline (full 0–23 still schedulable). */
  focusStartHour: number;
  focusEndHour: number;
}

export type NewTaskInput = {
  date: string;
  title: string;
  duration: number;
  categoryId: string;
  startMinute: number;
} & Partial<Pick<Task, "priority" | "notes" | "description" | "projectId" | "dueDate" | "dueMinute" | "recurrence" | "endDate">>;

/** Unix epoch milliseconds — used for sync timestamps */
export type SyncTimestamp = number;

/** Per-entity metadata for future cloud sync (Phase 6.1+). */
export interface SyncEntityMeta {
  createdAt: SyncTimestamp;
  updatedAt: SyncTimestamp;
  deletedAt: SyncTimestamp | null;
  /** Installation that last mutated this row; null if unknown (pre-migration). */
  deviceId: string | null;
}

export interface Task extends SyncEntityMeta {
  id: string;
  date: string; // yyyy-MM-dd start date
  /** Minutes from midnight 0..1439 */
  startMinute: number;
  duration: number;
  categoryId: string;
  title: string;
  done: boolean;
  priority: TaskPriority;
  notes?: string;
  description?: string;
  projectId?: string;
  dueDate?: string;
  dueMinute?: number;
  recurrence: TaskRecurrence;
  /** When block crosses midnight */
  endDate?: string;
}

export interface TaskV1 {
  id: string;
  date: string;
  hour: number;
  title: string;
  duration: number;
  category: CategoryId;
  done: boolean;
}

export type HabitIcon = "languages" | "guitar" | "dumbbell" | "book";

export interface Habit extends SyncEntityMeta {
  id: string;
  name: string;
  icon: HabitIcon;
  completedDates: string[];
}

export interface Project extends SyncEntityMeta {
  id: string;
  name: string;
  categoryId: string;
  progress: number;
  description: string;
}

export type CardStatus = "backlog" | "todo" | "doing" | "done";
export type Priority = "low" | "medium" | "high";

export interface PipelineCard extends SyncEntityMeta {
  id: string;
  title: string;
  projectId: string;
  status: CardStatus;
  priority: Priority;
}

export type NoteKind =
  | "raw"
  | "task"
  | "project"
  | "habit"
  | "idea"
  | "reminder"
  | "journal"
  | "deferred";

export type BrainDumpStatus =
  | "captured"
  | "analyzing"
  | "ready"
  | "saved"
  | "partial"
  | "failed"
  | "dismissed";

export interface BrainDumpSuggestion {
  kind: NoteKind;
  title: string;
  description: string;
  categoryId?: string;
  priority?: TaskPriority;
  dueDate?: string;
  dueMinute?: number;
  /** Suggested schedule start (minutes from midnight) when kind is task/reminder */
  startMinute?: number;
  duration?: number;
  projectId?: string;
  nextAction?: string;
  uncertain?: boolean;
}

export interface Note extends SyncEntityMeta {
  id: string;
  text: string;
  kind?: NoteKind;
  status?: BrainDumpStatus;
  suggestion?: BrainDumpSuggestion;
  acceptedAt?: number;
  analysisError?: string;
}

export interface Review {
  wins: string;
  bottlenecks: string;
  priority: string;
}

export interface WeeklyReport {
  weekKey: string; // yyyy-'W'ww
  generatedAt: number;
  overview: string;
  accomplishments: string;
  incomplete: string;
  patterns: string;
  categoryDistribution: string;
  habits: string;
  projects: string;
  risks: string;
  nextWeek: string;
  /** Snapshot of stats used — for honesty checks */
  sourceStats: Record<string, unknown> | null;
}

export type PomodoroMode = "focus" | "break";

export interface PomodoroState {
  mode: PomodoroMode;
  endsAt: number | null;
  remaining: number;
}

export type WorkspaceMode = "own" | "demo";

export interface LifeStateV2 {
  version: 2;
  workspaceMode: WorkspaceMode;
  categories: UserCategory[];
  schedulePrefs: SchedulePrefs;
  tasks: Task[];
  habits: Habit[];
  projects: Project[];
  cards: PipelineCard[];
  notes: Note[];
  focusByDate: Record<string, string>;
  reviews: Record<string, Review>;
  weeklyReports: Record<string, WeeklyReport>;
  pomodoro: PomodoroState;
  pomodorosByDate: Record<string, number>;
  sidebarCollapsed: boolean;
  onboardingCompleted: boolean;
}

/** Document-level sync foundation (Phase 6.1); extended in 6.2+. */
export interface SyncFoundationState {
  migratedAt: SyncTimestamp | null;
  /** localStorage key holding JSON backup taken immediately before v2→v3 migration */
  preMigrationBackupKey: string | null;
}

export interface LifeStateV3 extends Omit<LifeStateV2, "version"> {
  version: 3;
  syncFoundation: SyncFoundationState;
}

export interface LifeStateV1 {
  version: 1;
  tasks: TaskV1[];
  habits: Habit[];
  projects: { id: string; name: string; category: CategoryId; progress: number; description: string }[];
  cards: PipelineCard[];
  notes: { id: string; text: string; createdAt: number }[];
  focusByDate: Record<string, string>;
  reviews: Record<string, Review>;
  pomodoro: PomodoroState;
  pomodorosByDate: Record<string, number>;
  sidebarCollapsed: boolean;
}

export type LifeState = LifeStateV3;