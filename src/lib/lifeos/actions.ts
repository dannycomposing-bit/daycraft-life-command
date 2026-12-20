import {
  clampProgress,
  clampStartMinute,
  MINUTES_PER_DAY,
  POMODORO_SECONDS,
  pomodoroRemaining,
  shiftDateKey,
  toDateKey,
} from "./logic";
import {
  plannerBlockToNewTask,
  validatePlannerBlocks,
  type PlannerBlock,
  type PlannerValidation,
} from "./planner";
import { activeProjects, activeTasks, isTombstoned } from "./sync/active-entities";
import { getState, setState } from "./store";
import {
  newEntityMeta,
  publish,
  tombstoneCard,
  tombstoneHabit,
  tombstoneNote,
  tombstoneProject,
  tombstoneTask,
  touchCard,
  touchHabit,
  touchNote,
  touchProject,
  touchTask,
} from "./sync-bridge";
import {
  defaultStartMinute,
  guessHabitIcon,
  normalizeSuggestion,
  scheduleDateForSuggestion,
  taskPriority,
  type ApplyItemInput,
  type ApplyItemResult,
} from "./brain-dump-apply";
import type {
  Note,
  BrainDumpStatus,
  BrainDumpSuggestion,
  CardStatus,
  Habit,
  HabitIcon,
  PipelineCard,
  PomodoroMode,
  Project,
  Review,
  SchedulePrefs,
  NewTaskInput,
  Task,
  UserCategory,
  WeeklyReport,
} from "./types";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.floor(performance.now() * 1000).toString(36)}`;

function normalizeTaskFields(input: NewTaskInput): Omit<Task, "id" | "done"> {
  const startMinute = clampStartMinute(input.startMinute);
  const duration = Math.max(15, Math.round(input.duration));
  let endDate = input.endDate;
  if (startMinute + duration > MINUTES_PER_DAY && !endDate) {
    endDate = shiftDateKey(input.date, 1);
  }
  return {
    priority: input.priority ?? "medium",
    recurrence: input.recurrence ?? "none",
    notes: input.notes,
    description: input.description,
    projectId: input.projectId,
    dueDate: input.dueDate,
    dueMinute: input.dueMinute,
    date: input.date,
    title: input.title.trim(),
    categoryId: input.categoryId,
    startMinute,
    duration,
    endDate,
  };
}

// Tasks
export function addTask(input: NewTaskInput): string {
  const id = uid();
  const body = normalizeTaskFields(input);
  const task: Task = { ...body, id, done: false, ...newEntityMeta() };
  setState((s) => ({ ...s, tasks: [...s.tasks, task] }));
  publish("task", "create", task);
  return id;
}

export function addTasksBatch(items: NewTaskInput[]): string[] {
  const ids: string[] = [];
  const created: Task[] = [];
  setState((s) => {
    const added: Task[] = items.map((input) => {
      const id = uid();
      ids.push(id);
      const body = normalizeTaskFields(input);
      const task: Task = { ...body, id, done: false, ...newEntityMeta() };
      created.push(task);
      return task;
    });
    return { ...s, tasks: [...s.tasks, ...added] };
  });
  for (const task of created) publish("task", "create", task);
  return ids;
}

export type ApplyPlannerResult =
  | { ok: true; createdIds: string[]; updatedIds: string[] }
  | { ok: false; error: string; validation: PlannerValidation };

/** Apply an approved day plan — never removes existing tasks; validates overlaps first. */
export function applyPlannerPlan(planDate: string, blocks: PlannerBlock[]): ApplyPlannerResult {
  const snapshot = getState();
  if (!snapshot) return { ok: false, error: "Life OS store not loaded", validation: { ok: false, conflicts: [] } };

  const validation = validatePlannerBlocks(planDate, activeTasks(snapshot.tasks), blocks);
  if (!validation.ok) return { ok: false, error: validation.message ?? "Invalid plan", validation };

  const createdIds: string[] = [];
  const updatedIds: string[] = [];
  const syncCreates: Task[] = [];
  const syncUpdates: Task[] = [];

  setState((s) => {
    let tasks = [...s.tasks];
    for (const b of blocks) {
      if (b.sourceTaskId) {
        const idx = tasks.findIndex((t) => t.id === b.sourceTaskId);
        if (idx < 0) continue;
        const prev = tasks[idx]!;
        const normalized = normalizeTaskFields({
          date: planDate,
          title: b.title || prev.title,
          duration: b.duration,
          categoryId: b.categoryId,
          startMinute: b.startMinute,
          priority: b.priority,
          notes: b.notes ?? prev.notes,
          recurrence: prev.recurrence,
          description: prev.description,
          projectId: prev.projectId,
          endDate: b.startMinute + b.duration > MINUTES_PER_DAY ? shiftDateKey(planDate, 1) : undefined,
        });
        const next = touchTask({ ...prev, ...normalized, id: prev.id, done: prev.done });
        tasks[idx] = next;
        updatedIds.push(prev.id);
        syncUpdates.push(next);
      } else {
        const id = uid();
        const body = normalizeTaskFields(plannerBlockToNewTask(planDate, b));
        const task: Task = { ...body, id, done: false, ...newEntityMeta() };
        tasks.push(task);
        createdIds.push(id);
        syncCreates.push(task);
      }
    }
    return { ...s, tasks };
  });

  for (const t of syncCreates) publish("task", "create", t);
  for (const t of syncUpdates) publish("task", "update", t);

  return { ok: true, createdIds, updatedIds };
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id">>) {
  let updated: Task | null = null;
  setState((s) => ({
    ...s,
    tasks: s.tasks.map((t) => {
      if (t.id !== id) return t;
      const next = { ...t, ...patch, title: patch.title !== undefined ? patch.title.trim() || t.title : t.title };
      if (patch.startMinute !== undefined || patch.duration !== undefined || patch.date !== undefined) {
        const normalized = normalizeTaskFields({
          date: next.date,
          title: next.title,
          duration: next.duration,
          categoryId: next.categoryId,
          startMinute: next.startMinute,
          priority: next.priority,
          recurrence: next.recurrence,
          notes: next.notes,
          description: next.description,
          projectId: next.projectId,
          dueDate: next.dueDate,
          dueMinute: next.dueMinute,
          endDate: next.endDate,
        });
        updated = touchTask({ ...next, ...normalized });
        return updated;
      }
      updated = touchTask(next);
      return updated;
    }),
  }));
  if (updated) publish("task", "update", updated);
}
export function toggleTask(id: string) {
  let updated: Task | null = null;
  setState((s) => ({
    ...s,
    tasks: s.tasks.map((t) => {
      if (t.id !== id) return t;
      updated = touchTask({ ...t, done: !t.done });
      return updated;
    }),
  }));
  if (updated) publish("task", "update", updated);
}
export function deleteTask(id: string) {
  let tomb: Task | null = null;
  setState((s) => ({
    ...s,
    tasks: s.tasks.map((t) => {
      if (t.id !== id) return t;
      tomb = tombstoneTask(t);
      return tomb;
    }),
  }));
  if (tomb) publish("task", "delete", tomb);
}

/** Copy all tasks from `fromDate` to `toDate` (new ids, not done). Skips if target already has tasks. */
export function copyDaySchedule(fromDate: string, toDate: string, opts?: { overwrite?: boolean }) {
  const created: Task[] = [];
  setState((s) => {
    const existing = activeTasks(s.tasks).some((t) => t.date === toDate);
    if (existing && !opts?.overwrite) return s;
    const withoutTarget = opts?.overwrite
      ? s.tasks.filter((t) => t.date !== toDate || isTombstoned(t))
      : s.tasks;
    const copies: Task[] = activeTasks(s.tasks)
      .filter((t) => t.date === fromDate)
      .map((t) => ({
        ...t,
        id: uid(),
        date: toDate,
        done: false,
        ...newEntityMeta(),
      }));
    created.push(...copies);
    return { ...s, tasks: [...withoutTarget, ...copies] };
  });
  for (const c of created) publish("task", "create", c);
}

// Habits
export function addHabit(input: { name: string; icon: HabitIcon }): string | null {
  const name = input.name.trim();
  if (!name) return null;
  const id = uid();
  const habit: Habit = { id, name, icon: input.icon, completedDates: [], ...newEntityMeta() };
  setState((s) => ({
    ...s,
    habits: [...s.habits, habit],
  }));
  publish("habit", "create", habit);
  return id;
}
export function updateHabit(id: string, patch: Partial<Pick<Habit, "name" | "icon">>) {
  let updated: Habit | null = null;
  setState((s) => ({
    ...s,
    habits: s.habits.map((h) => {
      if (h.id !== id) return h;
      updated = touchHabit({ ...h, ...patch, name: patch.name?.trim() || h.name });
      return updated;
    }),
  }));
  if (updated) publish("habit", "update", updated);
}
export function deleteHabit(id: string) {
  let tomb: Habit | null = null;
  setState((s) => ({
    ...s,
    habits: s.habits.map((h) => {
      if (h.id !== id) return h;
      tomb = tombstoneHabit(h);
      return tomb;
    }),
  }));
  if (tomb) publish("habit", "delete", tomb);
}
export function toggleHabit(id: string, date: string) {
  let updated: Habit | null = null;
  setState((s) => ({
    ...s,
    habits: s.habits.map((h) => {
      if (h.id !== id) return h;
      const has = h.completedDates.includes(date);
      updated = touchHabit({
        ...h,
        completedDates: has
          ? h.completedDates.filter((d) => d !== date)
          : [...h.completedDates, date],
      });
      return updated;
    }),
  }));
  if (updated) publish("habit", "update", updated);
}

// Projects & pipeline
export function addProject(input: Omit<Project, "id" | "progress"> & { progress?: number }): string | null {
  const name = input.name.trim();
  if (!name) return null;
  const id = uid();
  const project: Project = {
    id,
    name,
    categoryId: input.categoryId,
    description: input.description.trim(),
    progress: clampProgress(input.progress ?? 0),
    ...newEntityMeta(),
  };
  setState((s) => ({
    ...s,
    projects: [...s.projects, project],
  }));
  publish("project", "create", project);
  return id;
}

export function addCategory(input: { name: string; color: string; icon: UserCategory["icon"] }) {
  const name = input.name.trim();
  if (!name) return null;
  const id = uid();
  setState((s) => ({
    ...s,
    categories: [...s.categories, { id, name, color: input.color, icon: input.icon }],
  }));
  return id;
}

export function updateCategory(id: string, patch: Partial<Pick<UserCategory, "name" | "color" | "icon">>) {
  setState((s) => ({
    ...s,
    categories: s.categories.map((c) =>
      c.id === id ? { ...c, ...patch, name: patch.name?.trim() || c.name } : c,
    ),
  }));
}

/** Reassign tasks/projects then remove category. Fails if built-in and no reassign target when tasks exist. */
export function deleteCategory(id: string, reassignToId?: string) {
  setState((s) => {
    const cat = s.categories.find((c) => c.id === id);
    if (!cat) return s;
    const using =
      activeTasks(s.tasks).some((t) => t.categoryId === id) ||
      activeProjects(s.projects).some((p) => p.categoryId === id);
    if (using && !reassignToId) return s;
  const target = reassignToId ?? "other";
    return {
      ...s,
      categories: s.categories.filter((c) => c.id !== id),
      tasks: s.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: target } : t)),
      projects: s.projects.map((p) => (p.categoryId === id ? { ...p, categoryId: target } : p)),
    };
  });
}

export function setSchedulePrefs(patch: Partial<SchedulePrefs>) {
  setState((s) => ({ ...s, schedulePrefs: { ...s.schedulePrefs, ...patch } }));
}

export function setOnboardingCompleted(done: boolean) {
  setState((s) => ({ ...s, onboardingCompleted: done }));
}

export function saveWeeklyReport(key: string, report: WeeklyReport, opts?: { allowOverwrite?: boolean }): boolean {
  const snapshot = getState();
  if (!snapshot) return false;
  if (snapshot.weeklyReports[key] && !opts?.allowOverwrite) return false;
  setState((s) => ({ ...s, weeklyReports: { ...s.weeklyReports, [key]: report } }));
  return true;
}

export function deleteWeeklyReport(key: string) {
  setState((s) => {
    const { [key]: _, ...rest } = s.weeklyReports;
    return { ...s, weeklyReports: rest };
  });
}

export function hasWeeklyReport(key: string): boolean {
  return !!getState()?.weeklyReports[key];
}
export function updateProject(id: string, patch: Partial<Omit<Project, "id">>) {
  let updated: Project | null = null;
  setState((s) => ({
    ...s,
    projects: s.projects.map((p) => {
      if (p.id !== id) return p;
      updated = touchProject({
        ...p,
        ...patch,
        name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
        description: patch.description !== undefined ? patch.description.trim() : p.description,
        progress: patch.progress !== undefined ? clampProgress(patch.progress) : p.progress,
      });
      return updated;
    }),
  }));
  if (updated) publish("project", "update", updated);
}
export function deleteProject(id: string) {
  const tombCards: PipelineCard[] = [];
  let tombProject: Project | null = null;
  setState((s) => ({
    ...s,
    projects: s.projects.map((p) => {
      if (p.id !== id) return p;
      tombProject = tombstoneProject(p);
      return tombProject;
    }),
    cards: s.cards.map((c) => {
      if (c.projectId !== id) return c;
      const t = tombstoneCard(c);
      tombCards.push(t);
      return t;
    }),
  }));
  if (tombProject) publish("project", "delete", tombProject);
  for (const c of tombCards) publish("card", "delete", c);
}
export function setProjectProgress(id: string, progress: number) {
  let updated: Project | null = null;
  setState((s) => ({
    ...s,
    projects: s.projects.map((p) => {
      if (p.id !== id) return p;
      updated = touchProject({ ...p, progress: clampProgress(progress) });
      return updated;
    }),
  }));
  if (updated) publish("project", "update", updated);
}
export function addCard(input: Omit<PipelineCard, "id">) {
  const card: PipelineCard = { ...input, id: uid(), ...newEntityMeta() };
  setState((s) => ({ ...s, cards: [...s.cards, card] }));
  publish("card", "create", card);
}
export function moveCard(id: string, status: CardStatus) {
  let updated: PipelineCard | null = null;
  setState((s) => ({
    ...s,
    cards: s.cards.map((c) => {
      if (c.id !== id) return c;
      updated = touchCard({ ...c, status });
      return updated;
    }),
  }));
  if (updated) publish("card", "update", updated);
}
export function updateCard(
  id: string,
  patch: Partial<Pick<PipelineCard, "title" | "priority" | "projectId" | "status">>,
) {
  let updated: PipelineCard | null = null;
  setState((s) => ({
    ...s,
    cards: s.cards.map((c) => {
      if (c.id !== id) return c;
      updated = touchCard({ ...c, ...patch, title: patch.title?.trim() || c.title });
      return updated;
    }),
  }));
  if (updated) publish("card", "update", updated);
}
export function deleteCard(id: string) {
  let tomb: PipelineCard | null = null;
  setState((s) => ({
    ...s,
    cards: s.cards.map((c) => {
      if (c.id !== id) return c;
      tomb = tombstoneCard(c);
      return tomb;
    }),
  }));
  if (tomb) publish("card", "delete", tomb);
}

// Notes / brain dump
export function addNote(text: string) {
  const ids = captureBrainDump(text);
  return ids[0];
}

/** Split on blank lines into separate captured entries; preserves each block verbatim. */
export function captureBrainDump(text: string): string[] {
  const parts = text.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return [];
  const ids: string[] = [];
  const created: Note[] = [];
  setState((s) => {
    const added: Note[] = parts.map((entry) => {
      const id = uid();
      ids.push(id);
      const note: Note = {
        id,
        text: entry,
        kind: "raw" as const,
        status: "captured" as const,
        ...newEntityMeta(),
      };
      created.push(note);
      return note;
    });
    return { ...s, notes: [...added, ...s.notes] };
  });
  for (const n of created) publish("note", "create", n);
  return ids;
}

export function updateNote(
  id: string,
  patch: Partial<Pick<Note, "kind" | "status" | "suggestion" | "acceptedAt" | "analysisError">>,
) {
  let updated: Note | null = null;
  setState((s) => ({
    ...s,
    notes: s.notes.map((n) => {
      if (n.id !== id) return n;
      updated = touchNote({ ...n, ...patch });
      return updated;
    }),
  }));
  if (updated) publish("note", "update", updated);
}

export function setNotesAnalyzing(ids: string[]) {
  const set = new Set(ids);
  setState((s) => ({
    ...s,
    notes: s.notes.map((n) => (set.has(n.id) ? { ...n, status: "analyzing" as BrainDumpStatus, analysisError: undefined } : n)),
  }));
}

export function dismissBrainDumpNote(id: string) {
  updateNote(id, { status: "dismissed", acceptedAt: Date.now() });
}

export function applyApprovedBrainDump(noteId: string, suggestion: BrainDumpSuggestion): ApplyItemResult {
  const snapshot = getState();
  if (!snapshot) return { ok: false, noteId, error: "Life OS store not loaded" };
  const note = snapshot.notes.find((n) => n.id === noteId);
  if (!note) return { ok: false, noteId, error: "Capture not found" };

  const s = normalizeSuggestion(snapshot, suggestion);
  const today = toDateKey(new Date());
  let recordId: string | undefined;

  switch (s.kind) {
    case "task":
    case "reminder": {
      const date = scheduleDateForSuggestion(s, today);
      recordId = addTask({
        date,
        title: s.title,
        startMinute: defaultStartMinute(s),
        duration: s.duration ?? 60,
        categoryId: s.categoryId ?? "other",
        priority: taskPriority(s),
        description: s.description,
        projectId: s.projectId,
        dueDate: s.dueDate,
        dueMinute: s.dueMinute,
      });
      break;
    }
    case "project": {
      if (!s.title.trim()) return { ok: false, noteId, error: "Project name is required" };
      const pid = addProject({
        name: s.title,
        categoryId: s.categoryId ?? "projects",
        description: s.description || s.nextAction || "",
      });
      if (!pid) return { ok: false, noteId, error: "Project name is required" };
      recordId = pid;
      break;
    }
    case "habit": {
      addHabit({ name: s.title, icon: guessHabitIcon(s.title) });
      break;
    }
    case "idea":
    case "journal":
    case "deferred":
      break;
    default:
      return { ok: false, noteId, error: `Unsupported kind: ${s.kind}` };
  }

  updateNote(noteId, {
    kind: s.kind,
    suggestion: s,
    status: "saved",
    acceptedAt: Date.now(),
    analysisError: undefined,
  });

  return { ok: true, noteId, recordKind: s.kind, recordId };
}

export function applyBrainDumpBatch(items: ApplyItemInput[]): {
  succeeded: ApplyItemResult[];
  failed: ApplyItemResult[];
} {
  const succeeded: ApplyItemResult[] = [];
  const failed: ApplyItemResult[] = [];
  for (const item of items) {
    const result = applyApprovedBrainDump(item.noteId, item.suggestion);
    if (result.ok) succeeded.push(result);
    else failed.push(result);
  }
  const noteIds = new Set(items.map((i) => i.noteId));
  if (failed.length > 0 && succeeded.length > 0) {
    for (const id of noteIds) {
      const wasOk = succeeded.some((r) => r.noteId === id);
      const wasBad = failed.some((r) => r.noteId === id);
      if (wasOk && wasBad) updateNote(id, { status: "partial" });
    }
  }
  return { succeeded, failed };
}

export function deleteNote(id: string) {
  let tomb: Note | null = null;
  setState((s) => ({
    ...s,
    notes: s.notes.map((n) => {
      if (n.id !== id) return n;
      tomb = tombstoneNote(n);
      return tomb;
    }),
  }));
  if (tomb) publish("note", "delete", tomb);
}

// Focus & review
export function setFocus(date: string, text: string) {
  setState((s) => ({ ...s, focusByDate: { ...s.focusByDate, [date]: text } }));
}
export function setReview(date: string, patch: Partial<Review>) {
  setState((s) => {
    const prev = s.reviews[date] ?? { wins: "", bottlenecks: "", priority: "" };
    return { ...s, reviews: { ...s.reviews, [date]: { ...prev, ...patch } } };
  });
}

// Pomodoro
export function startPomodoro() {
  setState((s) => {
    if (s.pomodoro.endsAt !== null) return s;
    return { ...s, pomodoro: { ...s.pomodoro, endsAt: Date.now() + s.pomodoro.remaining * 1000 } };
  });
}
export function pausePomodoro() {
  setState((s) => {
    if (s.pomodoro.endsAt === null) return s;
    return {
      ...s,
      pomodoro: { ...s.pomodoro, endsAt: null, remaining: pomodoroRemaining(s.pomodoro, Date.now()) },
    };
  });
}
export function setPomodoroMode(mode: PomodoroMode) {
  setState((s) => ({ ...s, pomodoro: { mode, endsAt: null, remaining: POMODORO_SECONDS[mode] } }));
}
export function resetPomodoro() {
  setState((s) => ({
    ...s,
    pomodoro: { mode: s.pomodoro.mode, endsAt: null, remaining: POMODORO_SECONDS[s.pomodoro.mode] },
  }));
}
/** Called when a session runs out: logs finished focus sessions, then flips mode. */
export function completePomodoro(date: string) {
  setState((s) => {
    const finishedFocus = s.pomodoro.mode === "focus";
    const next: PomodoroMode = finishedFocus ? "break" : "focus";
    return {
      ...s,
      pomodoro: { mode: next, endsAt: null, remaining: POMODORO_SECONDS[next] },
      pomodorosByDate: finishedFocus
        ? { ...s.pomodorosByDate, [date]: (s.pomodorosByDate[date] ?? 0) + 1 }
        : s.pomodorosByDate,
    };
  });
}

// UI
export function toggleSidebar() {
  setState((s) => ({ ...s, sidebarCollapsed: !s.sidebarCollapsed }));
}
