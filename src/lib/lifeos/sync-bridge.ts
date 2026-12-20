import type { Habit, Note, PipelineCard, Project, Task } from "./types";
import { getDeviceId } from "./sync/device-id";
import { stampNewEntity, stampTombstone, stampUpdated } from "./sync/entity-meta";
import { recordSyncMutation } from "./sync/record-mutation";
import type { SyncEntityKind } from "./sync/types";

export function syncClock(): number {
  return Date.now();
}

export function syncDevice(): string {
  return typeof window === "undefined" ? "ssr" : getDeviceId();
}

export function newEntityMeta() {
  return stampNewEntity(syncDevice(), syncClock());
}

export function touchTask(task: Task): Task {
  return { ...task, ...stampUpdated(task, syncDevice(), syncClock()) };
}

export function touchHabit(habit: Habit): Habit {
  return { ...habit, ...stampUpdated(habit, syncDevice(), syncClock()) };
}

export function touchProject(project: Project): Project {
  return { ...project, ...stampUpdated(project, syncDevice(), syncClock()) };
}

export function touchCard(card: PipelineCard): PipelineCard {
  return { ...card, ...stampUpdated(card, syncDevice(), syncClock()) };
}

export function touchNote(note: Note): Note {
  return { ...note, ...stampUpdated(note, syncDevice(), syncClock()) };
}

export function tombstoneTask(task: Task): Task {
  return { ...task, ...stampTombstone(task, syncDevice(), syncClock()) };
}

export function tombstoneHabit(habit: Habit): Habit {
  return { ...habit, ...stampTombstone(habit, syncDevice(), syncClock()) };
}

export function tombstoneProject(project: Project): Project {
  return { ...project, ...stampTombstone(project, syncDevice(), syncClock()) };
}

export function tombstoneCard(card: PipelineCard): PipelineCard {
  return { ...card, ...stampTombstone(card, syncDevice(), syncClock()) };
}

export function tombstoneNote(note: Note): Note {
  return { ...note, ...stampTombstone(note, syncDevice(), syncClock()) };
}

export function publish(kind: SyncEntityKind, operation: "create" | "update" | "delete", entity: Task | Habit | Project | PipelineCard | Note) {
  if (typeof window === "undefined") return;
  recordSyncMutation(kind, operation, entity);
}