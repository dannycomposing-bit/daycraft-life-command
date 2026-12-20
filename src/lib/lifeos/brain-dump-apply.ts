import { migrateLegacyCategoryId } from "./default-categories";
import { findActiveProject } from "./sync/active-entities";
import { clampStartMinute, toDateKey } from "./logic";
import type { BrainDumpSuggestion, HabitIcon, LifeState, NoteKind, TaskPriority } from "./types";

export interface ApplyItemInput {
  noteId: string;
  suggestion: BrainDumpSuggestion;
}

export type ApplyItemResult =
  | { ok: true; noteId: string; recordKind: NoteKind; recordId?: string }
  | { ok: false; noteId: string; error: string };

export function resolveCategoryId(state: LifeState, id?: string): string {
  if (!id) return "other";
  const ok = state.categories.some((c) => c.id === id);
  return ok ? id : migrateLegacyCategoryId(id);
}

export function resolveProjectId(state: LifeState, id?: string): string | undefined {
  if (!id) return undefined;
  return findActiveProject(state.projects, id) ? id : undefined;
}

export function normalizeSuggestion(state: LifeState, s: BrainDumpSuggestion): BrainDumpSuggestion {
  const kind = s.kind === "raw" ? "idea" : s.kind;
  return {
    ...s,
    kind,
    title: s.title.trim() || "Untitled",
    description: s.description?.trim() ?? "",
    categoryId: resolveCategoryId(state, s.categoryId),
    priority: s.priority ?? "medium",
    projectId: resolveProjectId(state, s.projectId),
    duration: s.duration ? Math.min(480, Math.max(15, Math.round(s.duration))) : undefined,
    startMinute: s.startMinute !== undefined ? clampStartMinute(s.startMinute) : undefined,
    dueMinute: s.dueMinute !== undefined ? clampStartMinute(s.dueMinute) : undefined,
  };
}

/** Pick default habit icon from title heuristics. */
export function guessHabitIcon(title: string): HabitIcon {
  const t = title.toLowerCase();
  if (t.includes("guitar") || t.includes("music")) return "guitar";
  if (t.includes("read") || t.includes("book")) return "book";
  if (t.includes("english") || t.includes("language")) return "languages";
  return "dumbbell";
}

export function scheduleDateForSuggestion(s: BrainDumpSuggestion, fallbackDate: string): string {
  return s.dueDate?.match(/^\d{4}-\d{2}-\d{2}$/) ? s.dueDate : fallbackDate;
}

export function defaultStartMinute(s: BrainDumpSuggestion): number {
  if (s.startMinute !== undefined) return s.startMinute;
  if (s.dueMinute !== undefined) return s.dueMinute;
  return 9 * 60;
}

export function taskPriority(s: BrainDumpSuggestion): TaskPriority {
  return s.priority ?? "medium";
}