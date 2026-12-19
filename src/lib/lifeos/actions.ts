import { clampProgress, POMODORO_SECONDS, pomodoroRemaining } from "./logic";
import { setState } from "./store";
import type {
  CardStatus,
  Habit,
  HabitIcon,
  PipelineCard,
  PomodoroMode,
  Project,
  Review,
  Task,
} from "./types";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.floor(performance.now() * 1000).toString(36)}`;

// Tasks
export function addTask(input: Omit<Task, "id" | "done">): string {
  const id = uid();
  setState((s) => ({ ...s, tasks: [...s.tasks, { ...input, id, done: false }] }));
  return id;
}
export function updateTask(id: string, patch: Partial<Omit<Task, "id">>) {
  setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
}
export function toggleTask(id: string) {
  setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }));
}
export function deleteTask(id: string) {
  setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
}

/** Copy all tasks from `fromDate` to `toDate` (new ids, not done). Skips if target already has tasks. */
export function copyDaySchedule(fromDate: string, toDate: string, opts?: { overwrite?: boolean }) {
  setState((s) => {
    const existing = s.tasks.some((t) => t.date === toDate);
    if (existing && !opts?.overwrite) return s;
    const withoutTarget = opts?.overwrite ? s.tasks.filter((t) => t.date !== toDate) : s.tasks;
    const copies = s.tasks
      .filter((t) => t.date === fromDate)
      .map((t) => ({
        ...t,
        id: uid(),
        date: toDate,
        done: false,
      }));
    return { ...s, tasks: [...withoutTarget, ...copies] };
  });
}

// Habits
export function addHabit(input: { name: string; icon: HabitIcon }) {
  const name = input.name.trim();
  if (!name) return;
  setState((s) => ({
    ...s,
    habits: [...s.habits, { id: uid(), name, icon: input.icon, completedDates: [] }],
  }));
}
export function updateHabit(id: string, patch: Partial<Pick<Habit, "name" | "icon">>) {
  setState((s) => ({
    ...s,
    habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch, name: patch.name?.trim() || h.name } : h)),
  }));
}
export function deleteHabit(id: string) {
  setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
}
export function toggleHabit(id: string, date: string) {
  setState((s) => ({
    ...s,
    habits: s.habits.map((h) => {
      if (h.id !== id) return h;
      const has = h.completedDates.includes(date);
      return {
        ...h,
        completedDates: has
          ? h.completedDates.filter((d) => d !== date)
          : [...h.completedDates, date],
      };
    }),
  }));
}

// Projects & pipeline
export function addProject(input: Omit<Project, "id" | "progress"> & { progress?: number }): string | null {
  const name = input.name.trim();
  if (!name) return null;
  const id = uid();
  setState((s) => ({
    ...s,
    projects: [
      ...s.projects,
      {
        id,
        name,
        category: input.category,
        description: input.description.trim(),
        progress: clampProgress(input.progress ?? 0),
      },
    ],
  }));
  return id;
}
export function updateProject(id: string, patch: Partial<Omit<Project, "id">>) {
  setState((s) => ({
    ...s,
    projects: s.projects.map((p) =>
      p.id === id
        ? {
            ...p,
            ...patch,
            name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
            description: patch.description !== undefined ? patch.description.trim() : p.description,
            progress: patch.progress !== undefined ? clampProgress(patch.progress) : p.progress,
          }
        : p,
    ),
  }));
}
export function deleteProject(id: string) {
  setState((s) => ({
    ...s,
    projects: s.projects.filter((p) => p.id !== id),
    cards: s.cards.filter((c) => c.projectId !== id),
  }));
}
export function setProjectProgress(id: string, progress: number) {
  setState((s) => ({
    ...s,
    projects: s.projects.map((p) => (p.id === id ? { ...p, progress: clampProgress(progress) } : p)),
  }));
}
export function addCard(input: Omit<PipelineCard, "id">) {
  setState((s) => ({ ...s, cards: [...s.cards, { ...input, id: uid() }] }));
}
export function moveCard(id: string, status: CardStatus) {
  setState((s) => ({ ...s, cards: s.cards.map((c) => (c.id === id ? { ...c, status } : c)) }));
}
export function updateCard(
  id: string,
  patch: Partial<Pick<PipelineCard, "title" | "priority" | "projectId" | "status">>,
) {
  setState((s) => ({
    ...s,
    cards: s.cards.map((c) => (c.id === id ? { ...c, ...patch, title: patch.title?.trim() || c.title } : c)),
  }));
}
export function deleteCard(id: string) {
  setState((s) => ({ ...s, cards: s.cards.filter((c) => c.id !== id) }));
}

// Notes
export function addNote(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return;
  setState((s) => ({ ...s, notes: [{ id: uid(), text: trimmed, createdAt: Date.now() }, ...s.notes] }));
}
export function deleteNote(id: string) {
  setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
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
