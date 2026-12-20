import type { Habit, Note, PipelineCard, Project, SyncEntityMeta, Task } from "../types";

export function isTombstoned(e: Pick<SyncEntityMeta, "deletedAt">): boolean {
  return e.deletedAt != null;
}

export function activeTasks(tasks: readonly Task[]): Task[] {
  return tasks.filter((t) => !isTombstoned(t));
}

export function activeHabits(habits: readonly Habit[]): Habit[] {
  return habits.filter((h) => !isTombstoned(h));
}

export function activeProjects(projects: readonly Project[]): Project[] {
  return projects.filter((p) => !isTombstoned(p));
}

export function activeCards(cards: readonly PipelineCard[]): PipelineCard[] {
  return cards.filter((c) => !isTombstoned(c));
}

export function activeNotes(notes: readonly Note[]): Note[] {
  return notes.filter((n) => !isTombstoned(n));
}

export function findActiveTask(tasks: readonly Task[], id: string): Task | undefined {
  const t = tasks.find((x) => x.id === id);
  return t && !isTombstoned(t) ? t : undefined;
}

export function findActiveProject(projects: readonly Project[], id: string): Project | undefined {
  const p = projects.find((x) => x.id === id);
  return p && !isTombstoned(p) ? p : undefined;
}

export function findActiveHabit(habits: readonly Habit[], id: string): Habit | undefined {
  const h = habits.find((x) => x.id === id);
  return h && !isTombstoned(h) ? h : undefined;
}

export function findActiveNote(notes: readonly Note[], id: string): Note | undefined {
  const n = notes.find((x) => x.id === id);
  return n && !isTombstoned(n) ? n : undefined;
}

export function findActiveCard(cards: readonly PipelineCard[], id: string): PipelineCard | undefined {
  const c = cards.find((x) => x.id === id);
  return c && !isTombstoned(c) ? c : undefined;
}