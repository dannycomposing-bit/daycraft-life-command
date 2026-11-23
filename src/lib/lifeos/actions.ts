import { clampProgress, POMODORO_SECONDS, pomodoroRemaining } from "./logic";
import { setState } from "./store";
import type {
  CardStatus,
  PipelineCard,
  PomodoroMode,
  Review,
  Task,
} from "./types";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.floor(performance.now() * 1000).toString(36)}`;

// Tasks
export function addTask(input: Omit<Task, "id" | "done">) {
  setState((s) => ({ ...s, tasks: [...s.tasks, { ...input, id: uid(), done: false }] }));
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

// Habits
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
